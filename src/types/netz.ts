import type { Timestamp } from 'firebase/firestore';

export type SocialPlatform = 'tiktok';
export type AccountType = 'profile' | 'business';
export type ConnectionMode = 'oauth_live' | 'workspace_sandbox';
export type HealthStatus = 'healthy' | 'expiring' | 'error' | 'disconnected';
export type MediaType = 'video' | 'image' | 'carousel';
export type PostStatus = 'draft' | 'scheduled' | 'queued' | 'published' | 'failed';
export type CommentSentiment = 'positive' | 'neutral' | 'question' | 'urgent';
export type CommentStatus = 'open' | 'replied' | 'hidden';
export type NotificationType = 'publish_success' | 'publish_error' | 'oauth_expiry' | 'api_rate_limit' | 'security';
export type NotificationSeverity = 'info' | 'warning' | 'critical';

export type NavSection =
  | 'overview'
  | 'accounts'
  | 'groups'
  | 'scheduler'
  | 'khmer_ai'
  | 'analytics'
  | 'comments'
  | 'health'
  | 'security';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: 'admin' | 'manager';
  activeAccountId: string;
  seededSample: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AccountGroup {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  color: string;
  description: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SocialAccount {
  id: string;
  ownerId: string;
  platform: SocialPlatform;
  accountType: AccountType;
  displayName: string;
  handle: string;
  externalId: string;
  groupId: string;
  connectionMode: ConnectionMode;
  healthStatus: HealthStatus;
  tokenFingerprint: string;
  tokenExpiresAt: string;
  lastSyncAt: string;
  lastError: string;
  apiQuotaUsed: number;
  followersCount: number;
  views30d: number;
  likes30d: number;
  engagementRate: number;
  publishingAuthorized: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ScheduledPost {
  id: string;
  ownerId: string;
  accountId: string;
  accountHandle: string;
  platform: SocialPlatform;
  groupId: string;
  title: string;
  caption: string;
  khmerCaption: string;
  mediaType: MediaType;
  mediaUrl: string;
  scheduledFor: string;
  status: PostStatus;
  retryCount: number;
  errorMessage: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CommentItem {
  id: string;
  ownerId: string;
  accountId: string;
  accountHandle: string;
  platform: SocialPlatform;
  postTitle: string;
  authorName: string;
  authorHandle: string;
  body: string;
  sentiment: CommentSentiment;
  status: CommentStatus;
  replyText: string;
  repliedAt: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface NotificationItem {
  id: string;
  ownerId: string;
  accountId: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
  read: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AuditLog {
  id: string;
  ownerId: string;
  actorEmail: string;
  action: string;
  resourceType: string;
  resourceId: string;
  details: string;
  createdAt?: Timestamp;
}

export interface OAuthProviderInfo {
  id: SocialPlatform;
  name: string;
  developerPortal: string;
  scopes: string[];
  requiredEnvVars: [string, string];
  apiRestrictionNote: string;
  publishingRequirement: string;
  configured: boolean;
  callbackUrl: string;
}

export interface OAuthProvidersResponse {
  appBaseUrl: string;
  vault: {
    encryptionAlgorithm: string;
    keySource: 'environment_secret' | 'runtime_ephemeral';
    activeEncryptedTokens: number;
  };
  providers: OAuthProviderInfo[];
}

export interface KhmerCaptionResult {
  hookLine: string;
  khmerCaption: string;
  englishTranslation: string;
  ctaKhmer: string;
  hashtags: string[];
  platformTip: string;
}

export interface KhmerReplyResult {
  khmerReply: string;
  englishReply: string;
}

// Synchronized verbatim with firebase-blueprint.json maxLength constraints
export const BLUEPRINT_LIMITS = {
  id: 128,
  email: 254,
  displayName: 100,
  userDisplayName: 120,
  photoURL: 500,
  groupName: 80,
  groupCategory: 60,
  groupColor: 24,
  groupDescription: 300,
  handle: 80,
  title: 160,
  caption: 2200,
  mediaUrl: 500,
  commentBody: 1000,
  errorMessage: 300,
  notifTitle: 140,
  notifMessage: 500,
  auditAction: 80,
  auditDetails: 500,
} as const;
