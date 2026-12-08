import { auth } from './firebase';
import type {
  KhmerCaptionResult,
  KhmerReplyResult,
  OAuthProvidersResponse,
  SocialPlatform,
} from '../types/netz';

async function getAuthHeaders(): Promise<HeadersInit> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must be signed in to perform this action.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function fetchOAuthProviders(): Promise<OAuthProvidersResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/oauth/providers', { headers });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to load OAuth providers.');
  }
  return data as OAuthProvidersResponse;
}

export async function requestOAuthConnectUrl(
  groupId: string
): Promise<{
  configured: boolean;
  url?: string;
  callbackUrl: string;
  requiredEnvVars?: [string, string];
  developerPortal?: string;
  message?: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/oauth/url', {
    method: 'POST',
    headers,
    body: JSON.stringify({ platform: 'tiktok', groupId }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to create TikTok OAuth authorization URL.');
  }
  return data;
}

export async function generateKhmerCaption(payload: {
  topic: string;
  tone: string;
  bilingual: boolean;
  targetAudience: string;
}): Promise<KhmerCaptionResult> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/khmer-caption', {
    method: 'POST',
    headers,
    body: JSON.stringify({ ...payload, platform: 'tiktok' }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'AI Khmer caption generation failed.');
  }
  return data as KhmerCaptionResult;
}

export async function generateKhmerReply(payload: {
  commentBody: string;
  authorName: string;
  postTitle: string;
}): Promise<KhmerReplyResult> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/khmer-reply', {
    method: 'POST',
    headers,
    body: JSON.stringify({ ...payload, platform: 'tiktok' }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'AI Khmer reply draft failed.');
  }
  return data as KhmerReplyResult;
}

export async function downloadMysqlSchema(): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/architecture/mysql-schema', { headers });
  if (!res.ok) throw new Error('Failed to export MySQL schema.');
  const sql = await res.text();
  const blob = new Blob([sql], { type: 'text/sql;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'netz_tiktok_manager_schema.sql';
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadArchitectureBlueprint(): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/architecture/blueprint', { headers });
  if (!res.ok) throw new Error('Failed to export architecture blueprint.');
  const json = await res.json();
  const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'netz_architecture_blueprint.json';
  a.click();
  URL.revokeObjectURL(url);
}
