import crypto from 'crypto';

interface EncryptedTokenEnvelope {
  iv: string;
  authTag: string;
  ciphertext: string;
  keyVersion: string;
  storedAt: string;
  expiresAt: string;
  platform: string;
  ownerUid: string;
}

// Ephemeral in-memory fallback key when TOKEN_ENCRYPTION_KEY is not configured in preview.
// Never logged or persisted to disk.
const EPHEMERAL_KEY = crypto.randomBytes(32);

function getEncryptionKey(): { key: Buffer; version: string } {
  const envHex = process.env.TOKEN_ENCRYPTION_KEY?.trim();
  if (envHex && /^[0-9a-fA-F]{64}$/.test(envHex)) {
    return { key: Buffer.from(envHex, 'hex'), version: 'env-v1' };
  }
  return { key: EPHEMERAL_KEY, version: 'ephemeral-runtime' };
}

// Server-side encrypted OAuth token vault (raw tokens never leave the server).
const encryptedVault = new Map<string, EncryptedTokenEnvelope>();

export function encryptAndStoreToken(params: {
  ownerUid: string;
  platform: string;
  externalId: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt: string;
}): { fingerprint: string; keyVersion: string } {
  const { key, version } = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  const plaintext = JSON.stringify({
    accessToken: params.accessToken,
    refreshToken: params.refreshToken || '',
  });

  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const fingerprint = `aes256_${crypto
    .createHash('sha256')
    .update(`${params.ownerUid}:${params.platform}:${params.externalId}:${Date.now()}`)
    .digest('hex')
    .slice(0, 20)}`;

  encryptedVault.set(fingerprint, {
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    ciphertext: encrypted.toString('hex'),
    keyVersion: version,
    storedAt: new Date().toISOString(),
    expiresAt: params.expiresAt,
    platform: params.platform,
    ownerUid: params.ownerUid,
  });

  return { fingerprint, keyVersion: version };
}

export function getVaultSummary(ownerUid: string): {
  encryptionAlgorithm: string;
  keySource: 'environment_secret' | 'runtime_ephemeral';
  activeEncryptedTokens: number;
} {
  const { version } = getEncryptionKey();
  let count = 0;
  for (const entry of encryptedVault.values()) {
    if (entry.ownerUid === ownerUid) count += 1;
  }
  return {
    encryptionAlgorithm: 'AES-256-GCM',
    keySource: version === 'env-v1' ? 'environment_secret' : 'runtime_ephemeral',
    activeEncryptedTokens: count,
  };
}

export function signOAuthState(payload: Record<string, string | number>): string {
  const { key } = getEncryptionKey();
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', key).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyOAuthState(state: string): Record<string, string | number> | null {
  const parts = state.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const { key } = getEncryptionKey();
  const expected = crypto.createHmac('sha256', key).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
