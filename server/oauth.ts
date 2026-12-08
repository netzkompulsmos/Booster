import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import { requireFirebaseAuth, type AuthenticatedRequest } from './auth.ts';
import { encryptAndStoreToken, getVaultSummary, signOAuthState, verifyOAuthState } from './crypto.ts';

export type SocialPlatform = 'tiktok';

interface ProviderSpec {
  id: SocialPlatform;
  name: string;
  developerPortal: string;
  scopes: string[];
  requiredEnvVars: [string, string];
  apiRestrictionNote: string;
  publishingRequirement: string;
}

const TIKTOK_PROVIDER: ProviderSpec = {
  id: 'tiktok',
  name: 'TikTok API v2',
  developerPortal: 'https://developers.tiktok.com/',
  scopes: ['user.info.basic', 'user.info.stats', 'video.list', 'video.publish'],
  requiredEnvVars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
  apiRestrictionNote:
    'Requires approved TikTok Content Posting API audit for direct public publishing; unaudited apps publish to creator inbox drafts.',
  publishingRequirement: 'TikTok Content Posting API approval',
};

function getAppBaseUrl(): string {
  const raw = process.env.APP_URL?.trim();
  if (raw && raw !== 'MY_APP_URL') {
    return raw.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

function getTikTokCredentials(): { clientId: string; clientSecret: string } | null {
  const clientId = process.env.TIKTOK_CLIENT_KEY?.trim() || '';
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET?.trim() || '';
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderPopupResultHtml(messagePayload: Record<string, unknown>, title: string, detail: string): string {
  const safeJson = JSON.stringify(messagePayload).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(title)}</title>
    <style>
      body { font-family: system-ui, sans-serif; background: #0f172a; color: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
      .box { max-width: 420px; padding: 28px; border: 1px solid #334155; border-radius: 12px; background: #1e293b; }
      h1 { font-size: 18px; margin: 0 0 8px; }
      p { font-size: 14px; color: #cbd5e1; margin: 0; line-height: 1.5; }
    </style>
  </head>
  <body>
    <div class="box">
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(detail)}</p>
    </div>
    <script>
      (function () {
        var payload = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(payload, '*');
          setTimeout(function () { window.close(); }, 600);
        }
      })();
    </script>
  </body>
</html>`;
}

export function registerOAuthRoutes(app: Express): void {
  // TikTok API v2 OAuth readiness and callback URI
  app.get('/api/oauth/providers', requireFirebaseAuth, (req: AuthenticatedRequest, res: Response) => {
    const baseUrl = getAppBaseUrl();
    const creds = getTikTokCredentials();

    res.json({
      appBaseUrl: baseUrl,
      vault: getVaultSummary(req.user!.uid),
      providers: [
        {
          ...TIKTOK_PROVIDER,
          configured: Boolean(creds),
          callbackUrl: `${baseUrl}/auth/callback/tiktok`,
        },
      ],
    });
  });

  // Construct direct TikTok OAuth 2.0 authorization URL for popup flow
  app.post('/api/oauth/url', requireFirebaseAuth, (req: AuthenticatedRequest, res: Response) => {
    const platform = String(req.body?.platform || 'tiktok');
    const groupId = typeof req.body?.groupId === 'string' ? req.body.groupId.slice(0, 128) : '';

    if (platform !== 'tiktok') {
      res.status(400).json({ error: 'Only TikTok OAuth 2.0 is supported in this workspace.' });
      return;
    }

    const baseUrl = getAppBaseUrl();
    const redirectUri = `${baseUrl}/auth/callback/tiktok`;
    const creds = getTikTokCredentials();

    if (!creds) {
      res.status(200).json({
        configured: false,
        platform: 'tiktok',
        callbackUrl: redirectUri,
        requiredEnvVars: TIKTOK_PROVIDER.requiredEnvVars,
        developerPortal: TIKTOK_PROVIDER.developerPortal,
        message: 'Configure TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET in Settings > Secrets to launch live TikTok API v2 OAuth.',
      });
      return;
    }

    const state = signOAuthState({
      uid: req.user!.uid,
      platform: 'tiktok',
      groupId,
      nonce: crypto.randomBytes(8).toString('hex'),
      exp: Date.now() + 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_key: creds.clientId,
      response_type: 'code',
      scope: TIKTOK_PROVIDER.scopes.join(','),
      redirect_uri: redirectUri,
      state,
    });
    const authUrl = `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}`;

    res.json({
      configured: true,
      platform: 'tiktok',
      url: authUrl,
      callbackUrl: redirectUri,
    });
  });

  // Handle TikTok OAuth callback (supporting optional trailing slash)
  const callbackHandler = async (req: Request, res: Response) => {
    const errorParam = typeof req.query.error === 'string' ? req.query.error : '';
    if (errorParam) {
      res.status(400).send(
        renderPopupResultHtml(
          { type: 'NETZ_OAUTH_ERROR', platform: 'tiktok', error: errorParam },
          'Authorization Declined',
          `TikTok returned an authorization error: ${errorParam}`
        )
      );
      return;
    }

    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const stateRaw = typeof req.query.state === 'string' ? req.query.state : '';
    const stateData = verifyOAuthState(stateRaw);

    if (!code || !stateData || stateData.platform !== 'tiktok' || typeof stateData.uid !== 'string') {
      res.status(400).send(
        renderPopupResultHtml(
          { type: 'NETZ_OAUTH_ERROR', platform: 'tiktok', error: 'Invalid or expired OAuth state.' },
          'Security Verification Failed',
          'The TikTok OAuth state signature was invalid or expired. Please try connecting again.'
        )
      );
      return;
    }

    const creds = getTikTokCredentials();
    if (!creds) {
      res.status(500).send(
        renderPopupResultHtml(
          { type: 'NETZ_OAUTH_ERROR', platform: 'tiktok', error: 'TikTok OAuth credentials are not configured.' },
          'Configuration Missing',
          'Server OAuth credentials for TikTok are not configured.'
        )
      );
      return;
    }

    const redirectUri = `${getAppBaseUrl()}/auth/callback/tiktok`;

    try {
      const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_key: creds.clientId,
          client_secret: creds.clientSecret,
          code,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
        }),
      });
      const tokenJson = (await tokenRes.json()) as Record<string, unknown>;
      if (!tokenRes.ok || typeof tokenJson.access_token !== 'string') {
        throw new Error('TikTok token exchange rejected by provider.');
      }

      const accessToken = tokenJson.access_token;
      const refreshToken = typeof tokenJson.refresh_token === 'string' ? tokenJson.refresh_token : '';
      const expiresIn = typeof tokenJson.expires_in === 'number' ? tokenJson.expires_in : 86400;
      let externalId =
        typeof tokenJson.open_id === 'string'
          ? tokenJson.open_id
          : `tiktok_${crypto.randomBytes(6).toString('hex')}`;
      let displayName = 'TikTok Account';
      let handle = '@tiktok_connected';
      let followersCount = 0;

      const profileRes = await fetch(
        'https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,username,follower_count',
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (profileRes.ok) {
        const profileJson = (await profileRes.json()) as {
          data?: { user?: { open_id?: string; display_name?: string; username?: string; follower_count?: number } };
        };
        const u = profileJson.data?.user;
        if (u?.open_id) externalId = u.open_id;
        if (u?.display_name) displayName = u.display_name;
        if (u?.username) handle = u.username.startsWith('@') ? u.username : `@${u.username}`;
        if (typeof u?.follower_count === 'number') followersCount = u.follower_count;
      }

      const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();
      const { fingerprint } = encryptAndStoreToken({
        ownerUid: stateData.uid,
        platform: 'tiktok',
        externalId,
        accessToken,
        refreshToken,
        expiresAt: tokenExpiresAt,
      });

      const safeAccount = {
        platform: 'tiktok' as const,
        accountType: 'profile' as const,
        displayName,
        handle,
        externalId,
        groupId: typeof stateData.groupId === 'string' ? stateData.groupId : '',
        connectionMode: 'oauth_live' as const,
        healthStatus: 'healthy' as const,
        tokenFingerprint: fingerprint,
        tokenExpiresAt,
        followersCount,
      };

      res.send(
        renderPopupResultHtml(
          { type: 'NETZ_OAUTH_SUCCESS', account: safeAccount },
          'TikTok Account Authorized',
          `${displayName} (${handle}) connected securely with AES-256-GCM encrypted tokens.`
        )
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TikTok OAuth token exchange failed.';
      res.status(502).send(
        renderPopupResultHtml(
          { type: 'NETZ_OAUTH_ERROR', platform: 'tiktok', error: msg },
          'Connection Failed',
          msg
        )
      );
    }
  };

  app.get(['/auth/callback/tiktok', '/auth/callback/tiktok/'], callbackHandler);
}
