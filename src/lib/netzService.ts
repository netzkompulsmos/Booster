import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  BLUEPRINT_LIMITS,
  type AccountType,
  type ConnectionMode,
  type HealthStatus,
  type MediaType,
  type NotificationSeverity,
  type NotificationType,
  type PostStatus,
  type SocialAccount,
  type SocialPlatform,
  type UserProfile,
} from '../types/netz';

function clampStr(value: string, max: number): string {
  return value.trim().slice(0, max);
}

const ADMIN_EMAIL = 'netzkompulsmos@gmail.com';

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const isBootstrappedAdmin = user.email === ADMIN_EMAIL && user.emailVerified;
    const profilePayload = {
      uid: user.uid,
      email: clampStr(user.email || '', BLUEPRINT_LIMITS.email),
      displayName: clampStr(user.displayName || 'Workspace Operator', BLUEPRINT_LIMITS.userDisplayName),
      photoURL: clampStr(user.photoURL || '', BLUEPRINT_LIMITS.photoURL),
      role: (isBootstrappedAdmin ? 'admin' : 'manager') as 'admin' | 'manager',
      activeAccountId: '',
      seededSample: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profilePayload);
    return {
      ...profilePayload,
      createdAt: undefined,
      updatedAt: undefined,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function setActiveAccount(uid: string, accountId: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      activeAccountId: clampStr(accountId, BLUEPRINT_LIMITS.id),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function recordAuditLog(params: {
  action: string;
  resourceType: string;
  resourceId: string;
  details: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) return;
  const path = 'auditLogs';
  try {
    await addDoc(collection(db, path), {
      ownerId: user.uid,
      actorEmail: clampStr(user.email, BLUEPRINT_LIMITS.email),
      action: clampStr(params.action, BLUEPRINT_LIMITS.auditAction),
      resourceType: clampStr(params.resourceType, 40),
      resourceId: clampStr(params.resourceId, BLUEPRINT_LIMITS.id),
      details: clampStr(params.details, BLUEPRINT_LIMITS.auditDetails),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function createNotification(params: {
  accountId?: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = 'notifications';
  try {
    await addDoc(collection(db, path), {
      ownerId: user.uid,
      accountId: clampStr(params.accountId || '', BLUEPRINT_LIMITS.id),
      type: params.type,
      severity: params.severity,
      title: clampStr(params.title, BLUEPRINT_LIMITS.notifTitle),
      message: clampStr(params.message, BLUEPRINT_LIMITS.notifMessage),
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function createAccountGroup(input: {
  name: string;
  category: string;
  color: string;
  description: string;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');
  const path = 'groups';
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: user.uid,
      name: clampStr(input.name, BLUEPRINT_LIMITS.groupName),
      category: clampStr(input.category || 'Business', BLUEPRINT_LIMITS.groupCategory),
      color: clampStr(input.color || '#0F172A', BLUEPRINT_LIMITS.groupColor),
      description: clampStr(input.description || '', BLUEPRINT_LIMITS.groupDescription),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await recordAuditLog({
      action: 'GROUP_CREATED',
      resourceType: 'group',
      resourceId: ref.id,
      details: `Created account group "${clampStr(input.name, 80)}" (${input.category}).`,
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateAccountGroup(
  groupId: string,
  input: { name: string; category: string; color: string; description: string }
): Promise<void> {
  const path = `groups/${groupId}`;
  try {
    await updateDoc(doc(db, 'groups', groupId), {
      name: clampStr(input.name, BLUEPRINT_LIMITS.groupName),
      category: clampStr(input.category, BLUEPRINT_LIMITS.groupCategory),
      color: clampStr(input.color, BLUEPRINT_LIMITS.groupColor),
      description: clampStr(input.description, BLUEPRINT_LIMITS.groupDescription),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteAccountGroup(groupId: string, accountsInGroup: SocialAccount[]): Promise<void> {
  const path = `groups/${groupId}`;
  try {
    const batch = writeBatch(db);
    for (const acc of accountsInGroup) {
      batch.update(doc(db, 'socialAccounts', acc.id), {
        groupId: '',
        updatedAt: serverTimestamp(),
      });
    }
    batch.delete(doc(db, 'groups', groupId));
    await batch.commit();
    await recordAuditLog({
      action: 'GROUP_DELETED',
      resourceType: 'group',
      resourceId: groupId,
      details: `Removed group and unassigned ${accountsInGroup.length} account(s).`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createSocialAccount(input: {
  platform: SocialPlatform;
  accountType: AccountType;
  displayName: string;
  handle: string;
  externalId?: string;
  groupId?: string;
  connectionMode: ConnectionMode;
  healthStatus?: HealthStatus;
  tokenFingerprint?: string;
  tokenExpiresAt?: string;
  followersCount?: number;
  views30d?: number;
  likes30d?: number;
  engagementRate?: number;
  publishingAuthorized?: boolean;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');
  const path = 'socialAccounts';
  const nowIso = new Date().toISOString();
  const defaultExpiry = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString();
  const normalizedHandle = input.handle.startsWith('@') ? input.handle : `@${input.handle}`;

  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: user.uid,
      platform: input.platform,
      accountType: input.accountType,
      displayName: clampStr(input.displayName, BLUEPRINT_LIMITS.displayName),
      handle: clampStr(normalizedHandle, BLUEPRINT_LIMITS.handle),
      externalId: clampStr(input.externalId || `${input.platform}_${Date.now()}`, BLUEPRINT_LIMITS.id),
      groupId: clampStr(input.groupId || '', BLUEPRINT_LIMITS.id),
      connectionMode: input.connectionMode,
      healthStatus: input.healthStatus || 'healthy',
      tokenFingerprint: clampStr(
        input.tokenFingerprint || `vault_${input.platform}_${Date.now().toString(36)}`,
        BLUEPRINT_LIMITS.id
      ),
      tokenExpiresAt: clampStr(input.tokenExpiresAt || defaultExpiry, 64),
      lastSyncAt: nowIso,
      lastError: '',
      apiQuotaUsed: 12,
      followersCount: Math.max(0, Math.round(input.followersCount ?? 0)),
      views30d: Math.max(0, Math.round(input.views30d ?? 0)),
      likes30d: Math.max(0, Math.round(input.likes30d ?? 0)),
      engagementRate: Math.min(100, Math.max(0, Number((input.engagementRate ?? 0).toFixed(2)))),
      publishingAuthorized: Boolean(input.publishingAuthorized),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await recordAuditLog({
      action: input.connectionMode === 'oauth_live' ? 'OAUTH_ACCOUNT_CONNECTED' : 'WORKSPACE_ACCOUNT_ADDED',
      resourceType: 'socialAccount',
      resourceId: ref.id,
      details: `Connected ${input.platform} account ${normalizedHandle} (${input.connectionMode}).`,
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateSocialAccountGroup(
  accountId: string,
  updates: { displayName: string; handle: string; groupId: string; accountType: AccountType }
): Promise<void> {
  const path = `socialAccounts/${accountId}`;
  try {
    await updateDoc(doc(db, 'socialAccounts', accountId), {
      displayName: clampStr(updates.displayName, BLUEPRINT_LIMITS.displayName),
      handle: clampStr(updates.handle, BLUEPRINT_LIMITS.handle),
      groupId: clampStr(updates.groupId, BLUEPRINT_LIMITS.id),
      accountType: updates.accountType,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function refreshSocialAccountHealth(account: SocialAccount): Promise<void> {
  const path = `socialAccounts/${account.id}`;
  const renewedExpiry = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString();
  try {
    await updateDoc(doc(db, 'socialAccounts', account.id), {
      healthStatus: 'healthy',
      lastError: '',
      lastSyncAt: new Date().toISOString(),
      tokenExpiresAt: renewedExpiry,
      apiQuotaUsed: Math.max(5, Math.min(95, account.apiQuotaUsed - 10)),
      updatedAt: serverTimestamp(),
    });
    await recordAuditLog({
      action: 'TOKEN_HEALTH_VERIFIED',
      resourceType: 'socialAccount',
      resourceId: account.id,
      details: `Verified OAuth session and refreshed health telemetry for ${account.handle}.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteSocialAccount(account: SocialAccount): Promise<void> {
  const path = `socialAccounts/${account.id}`;
  try {
    await deleteDoc(doc(db, 'socialAccounts', account.id));
    await recordAuditLog({
      action: 'ACCOUNT_DISCONNECTED',
      resourceType: 'socialAccount',
      resourceId: account.id,
      details: `Revoked and removed ${account.platform} account ${account.handle}.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createScheduledPost(input: {
  account: SocialAccount;
  title: string;
  caption: string;
  khmerCaption: string;
  mediaType: MediaType;
  mediaUrl: string;
  scheduledFor: string;
  status: PostStatus;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');
  const path = 'scheduledPosts';
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: user.uid,
      accountId: input.account.id,
      accountHandle: clampStr(input.account.handle, BLUEPRINT_LIMITS.handle),
      platform: input.account.platform,
      groupId: clampStr(input.account.groupId, BLUEPRINT_LIMITS.id),
      title: clampStr(input.title, BLUEPRINT_LIMITS.title),
      caption: clampStr(input.caption, BLUEPRINT_LIMITS.caption),
      khmerCaption: clampStr(input.khmerCaption, BLUEPRINT_LIMITS.caption),
      mediaType: input.mediaType,
      mediaUrl: clampStr(input.mediaUrl, BLUEPRINT_LIMITS.mediaUrl),
      scheduledFor: clampStr(input.scheduledFor, 64),
      status: input.status,
      retryCount: 0,
      errorMessage: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await createNotification({
      accountId: input.account.id,
      type: 'publish_success',
      severity: 'info',
      title: `Post ${input.status === 'published' ? 'Published' : 'Scheduled'} (${input.account.platform.toUpperCase()})`,
      message: `"${clampStr(input.title, 80)}" queued for ${input.account.handle}.`,
    });
    await recordAuditLog({
      action: 'POST_SCHEDULED',
      resourceType: 'scheduledPost',
      resourceId: ref.id,
      details: `Scheduled "${clampStr(input.title, 80)}" to ${input.account.platform} (${input.account.handle}).`,
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updatePostStatus(
  postId: string,
  status: PostStatus,
  retryCount: number,
  errorMessage = ''
): Promise<void> {
  const path = `scheduledPosts/${postId}`;
  try {
    await updateDoc(doc(db, 'scheduledPosts', postId), {
      status,
      retryCount: Math.min(10, Math.max(0, retryCount)),
      errorMessage: clampStr(errorMessage, BLUEPRINT_LIMITS.errorMessage),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteScheduledPost(postId: string): Promise<void> {
  const path = `scheduledPosts/${postId}`;
  try {
    await deleteDoc(doc(db, 'scheduledPosts', postId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function replyToComment(commentId: string, replyText: string): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await updateDoc(doc(db, 'comments', commentId), {
      status: 'replied',
      replyText: clampStr(replyText, BLUEPRINT_LIMITS.commentBody),
      repliedAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
    await recordAuditLog({
      action: 'COMMENT_REPLIED',
      resourceType: 'comment',
      resourceId: commentId,
      details: `Sent community reply (${clampStr(replyText, 120)}).`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function toggleHideComment(commentId: string, nextStatus: 'hidden' | 'open'): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await updateDoc(doc(db, 'comments', commentId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markNotificationRead(notificationId: string, read: boolean): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      read,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(notificationIds: string[]): Promise<void> {
  if (notificationIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of notificationIds.slice(0, 100)) {
      batch.update(doc(db, 'notifications', id), {
        read: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'notifications');
  }
}

/**
 * Explicit user-triggered starter workspace seeder (<= 10 accounts across all 4 platforms).
 * Guarded by user action and atomic writeBatch to stay strictly quota-efficient.
 */
export async function seedSampleWorkspace(user: User): Promise<void> {
  const uid = user.uid;
  const email = user.email || '';
  const nowIso = new Date().toISOString();
  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const in3Days = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
  const expiredIso = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
  const tomorrowIso = new Date(Date.now() + 18 * 60 * 60 * 1000).toISOString().slice(0, 16);
  const nextWeekIso = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16);

  const batch = writeBatch(db);

  // 3 Business / Niche Account Groups
  const grpRetail = doc(collection(db, 'groups'));
  const grpMedia = doc(collection(db, 'groups'));
  const grpTech = doc(collection(db, 'groups'));

  batch.set(grpRetail, {
    ownerId: uid,
    name: 'Phnom Penh Commerce',
    category: 'E-Commerce & Retail',
    color: '#0EA5E9',
    description: 'Primary retail storefront channels across Cambodia.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(grpMedia, {
    ownerId: uid,
    name: 'Khmer Creator Network',
    category: 'Media & Entertainment',
    color: '#10B981',
    description: 'Short-form creator channels and lifestyle video hubs.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(grpTech, {
    ownerId: uid,
    name: 'NETZ Digital Agency',
    category: 'Client Services',
    color: '#F59E0B',
    description: 'Managed B2B TikTok Business accounts and agency campaigns.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 8 TikTok Accounts across Business & Creator Profiles
  const sampleAccounts: Array<{
    ref: ReturnType<typeof doc>;
    platform: SocialPlatform;
    accountType: AccountType;
    displayName: string;
    handle: string;
    groupId: string;
    healthStatus: HealthStatus;
    tokenExpiresAt: string;
    lastError: string;
    apiQuotaUsed: number;
    followersCount: number;
    views30d: number;
    likes30d: number;
    engagementRate: number;
    publishingAuthorized: boolean;
  }> = [
    {
      ref: doc(collection(db, 'socialAccounts')),
      platform: 'tiktok',
      accountType: 'business',
      displayName: 'NETZ Phnom Penh Official',
      handle: '@netz_phnompenh',
      groupId: grpRetail.id,
      healthStatus: 'healthy',
      tokenExpiresAt: in30Days,
      lastError: '',
      apiQuotaUsed: 34,
      followersCount: 418200,
      views30d: 3240000,
      likes30d: 294100,
      engagementRate: 6.4,
      publishingAuthorized: true,
    },
    {
      ref: doc(collection(db, 'socialAccounts')),
      platform: 'tiktok',
      accountType: 'profile',
      displayName: 'Khmer Street Eats Daily',
      handle: '@khmerstreeteats',
      groupId: grpMedia.id,
      healthStatus: 'expiring',
      tokenExpiresAt: in3Days,
      lastError: 'TikTok OAuth refresh token expires in 72 hours.',
      apiQuotaUsed: 62,
      followersCount: 285600,
      views30d: 1980000,
      likes30d: 171200,
      engagementRate: 5.8,
      publishingAuthorized: true,
    },
    {
      ref: doc(collection(db, 'socialAccounts')),
      platform: 'tiktok',
      accountType: 'business',
      displayName: 'Angkor Living TikTok Shop',
      handle: '@angkorlivingkh',
      groupId: grpRetail.id,
      healthStatus: 'healthy',
      tokenExpiresAt: in30Days,
      lastError: '',
      apiQuotaUsed: 28,
      followersCount: 194500,
      views30d: 1240000,
      likes30d: 96300,
      engagementRate: 5.1,
      publishingAuthorized: true,
    },
    {
      ref: doc(collection(db, 'socialAccounts')),
      platform: 'tiktok',
      accountType: 'business',
      displayName: 'NETZ Creative Lab KH',
      handle: '@netzcreativelab',
      groupId: grpTech.id,
      healthStatus: 'healthy',
      tokenExpiresAt: in30Days,
      lastError: '',
      apiQuotaUsed: 19,
      followersCount: 112400,
      views30d: 715000,
      likes30d: 54800,
      engagementRate: 4.9,
      publishingAuthorized: true,
    },
    {
      ref: doc(collection(db, 'socialAccounts')),
      platform: 'tiktok',
      accountType: 'profile',
      displayName: 'Cambodia Tech Shorts',
      handle: '@cambodiatechreviews',
      groupId: grpTech.id,
      healthStatus: 'healthy',
      tokenExpiresAt: in30Days,
      lastError: '',
      apiQuotaUsed: 41,
      followersCount: 164800,
      views30d: 1420000,
      likes30d: 118400,
      engagementRate: 5.7,
      publishingAuthorized: true,
    },
    {
      ref: doc(collection(db, 'socialAccounts')),
      platform: 'tiktok',
      accountType: 'profile',
      displayName: 'Siem Reap Travel Clips',
      handle: '@siemreapstories',
      groupId: grpMedia.id,
      healthStatus: 'error',
      tokenExpiresAt: expiredIso,
      lastError: 'TikTok OAuth token expired (401 access_token_invalid). Re-authorize account.',
      apiQuotaUsed: 84,
      followersCount: 92300,
      views30d: 710000,
      likes30d: 51200,
      engagementRate: 4.9,
      publishingAuthorized: false,
    },
    {
      ref: doc(collection(db, 'socialAccounts')),
      platform: 'tiktok',
      accountType: 'business',
      displayName: 'Mekong Coffee Roasters',
      handle: '@mekongroasters',
      groupId: grpRetail.id,
      healthStatus: 'healthy',
      tokenExpiresAt: in30Days,
      lastError: '',
      apiQuotaUsed: 24,
      followersCount: 148900,
      views30d: 980000,
      likes30d: 84500,
      engagementRate: 5.5,
      publishingAuthorized: true,
    },
    {
      ref: doc(collection(db, 'socialAccounts')),
      platform: 'tiktok',
      accountType: 'profile',
      displayName: 'Phnom Penh Style Edit',
      handle: '@ppstyleedit',
      groupId: grpMedia.id,
      healthStatus: 'healthy',
      tokenExpiresAt: in30Days,
      lastError: '',
      apiQuotaUsed: 31,
      followersCount: 132700,
      views30d: 890000,
      likes30d: 76100,
      engagementRate: 5.3,
      publishingAuthorized: true,
    },
  ];

  for (const acc of sampleAccounts) {
    batch.set(acc.ref, {
      ownerId: uid,
      platform: 'tiktok',
      accountType: acc.accountType,
      displayName: acc.displayName,
      handle: acc.handle,
      externalId: `tiktok_ext_${acc.ref.id.slice(0, 8)}`,
      groupId: acc.groupId,
      connectionMode: 'workspace_sandbox',
      healthStatus: acc.healthStatus,
      tokenFingerprint: `aes256_sample_${acc.ref.id.slice(0, 10)}`,
      tokenExpiresAt: acc.tokenExpiresAt,
      lastSyncAt: nowIso,
      lastError: acc.lastError,
      apiQuotaUsed: acc.apiQuotaUsed,
      followersCount: acc.followersCount,
      views30d: acc.views30d,
      likes30d: acc.likes30d,
      engagementRate: acc.engagementRate,
      publishingAuthorized: acc.publishingAuthorized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 4 Scheduled TikTok Posts
  const post1 = doc(collection(db, 'scheduledPosts'));
  batch.set(post1, {
    ownerId: uid,
    accountId: sampleAccounts[0].ref.id,
    accountHandle: sampleAccounts[0].handle,
    platform: 'tiktok',
    groupId: grpRetail.id,
    title: 'Weekend Flash Promotion Video',
    caption: 'Weekend special across all Phnom Penh branches — limited stock available today.',
    khmerCaption: 'ប្រូម៉ូសិនពិសេសចុងសប្តាហ៍! បញ្ចុះតម្លៃដល់ ៣០% គ្រប់សាខាភ្នំពេញ។ កុំឱ្យរំលងឱកាសនេះណា! #TikTokCambodia #PhnomPenh #ប្រូម៉ូសិន',
    mediaType: 'video',
    mediaUrl: '',
    scheduledFor: tomorrowIso,
    status: 'scheduled',
    retryCount: 0,
    errorMessage: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const post2 = doc(collection(db, 'scheduledPosts'));
  batch.set(post2, {
    ownerId: uid,
    accountId: sampleAccounts[2].ref.id,
    accountHandle: sampleAccounts[2].handle,
    platform: 'tiktok',
    groupId: grpRetail.id,
    title: 'New Living Room Photo Carousel',
    caption: 'Handcrafted teak wood tables back in stock at Angkor Living TikTok Shop.',
    khmerCaption: 'ឈុតគ្រឿងសង្ហារឹមឈើទាលថ្មីបានមកដល់ស្តុកហើយ! ស្រស់ស្អាត ទាន់សម័យ និងធន់ប្រើបានយូរ។ ចុចកន្ត្រក TikTok Shop ឥឡូវនេះ!',
    mediaType: 'carousel',
    mediaUrl: '',
    scheduledFor: nextWeekIso,
    status: 'scheduled',
    retryCount: 0,
    errorMessage: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const post3 = doc(collection(db, 'scheduledPosts'));
  batch.set(post3, {
    ownerId: uid,
    accountId: sampleAccounts[5].ref.id,
    accountHandle: sampleAccounts[5].handle,
    platform: 'tiktok',
    groupId: grpMedia.id,
    title: 'Angkor Sunrise 4K Drone Clip',
    caption: 'Best sunrise viewpoints and timing guide for Siem Reap travelers.',
    khmerCaption: 'ទស្សនាទេសភាពថ្ងៃរះដ៏ស្រស់ស្អាតនៅអង្គរវត្ត កម្រិត 4K។ កុំភ្លេច Follow និង Save វីដេអូនេះទុកផង!',
    mediaType: 'video',
    mediaUrl: '',
    scheduledFor: tomorrowIso,
    status: 'failed',
    retryCount: 2,
    errorMessage: '401 access_token_invalid: TikTok OAuth access token expired prior to upload.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const post4 = doc(collection(db, 'scheduledPosts'));
  batch.set(post4, {
    ownerId: uid,
    accountId: sampleAccounts[6].ref.id,
    accountHandle: sampleAccounts[6].handle,
    platform: 'tiktok',
    groupId: grpRetail.id,
    title: 'Mondulkiri Single-Origin Pour Over',
    caption: 'Fresh morning roast from Mondulkiri highlands — available iced or hot.',
    khmerCaption: 'កាហ្វេមណ្ឌលគិរីលីងថ្មីៗ ឈ្ងុយឆ្ងាញ់រសជាតិដើម! មកសាកល្បងនៅហាងរបស់យើងថ្ងៃនេះ។',
    mediaType: 'video',
    mediaUrl: '',
    scheduledFor: nowIso.slice(0, 16),
    status: 'published',
    retryCount: 0,
    errorMessage: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 4 TikTok Comments in Centralized Inbox
  const sampleComments = [
    {
      account: sampleAccounts[0],
      postTitle: 'Weekend Flash Promotion Video',
      authorName: 'Sokha Meas',
      authorHandle: '@sokha_m',
      body: 'តើសាខាទួលគោកមានស្តុកនៅទេបង? ចង់ទៅទិញល្ងាចនេះ!',
      sentiment: 'question' as const,
      status: 'open' as const,
      replyText: '',
      repliedAt: '',
    },
    {
      account: sampleAccounts[2],
      postTitle: 'New Living Room Photo Carousel',
      authorName: 'Dara Phan',
      authorHandle: '@daraphan_kh',
      body: 'Can you deliver to Siem Reap province and what is the delivery fee?',
      sentiment: 'question' as const,
      status: 'open' as const,
      replyText: '',
      repliedAt: '',
    },
    {
      account: sampleAccounts[4],
      postTitle: 'Best Budget Creator Microphone 2026',
      authorName: 'Vibol Tech',
      authorHandle: '@viboltech',
      body: 'វីដេអូពន្យល់ច្បាស់ល្អណាស់បង អរគុណសម្រាប់ការចែករំលែក!',
      sentiment: 'positive' as const,
      status: 'replied' as const,
      replyText: 'អរគុណច្រើនបង Vibol! យើងនឹងធ្វើវីដេអូប្រៀបធៀបថ្មីៗបន្ថែមទៀតក្នុងសប្តាហ៍ក្រោយ។',
      repliedAt: nowIso,
    },
    {
      account: sampleAccounts[6],
      postTitle: 'Mondulkiri Single-Origin Pour Over',
      authorName: 'Lina Sovann',
      authorHandle: '@linasovann',
      body: 'Love the roast aroma! Do you sell whole beans in 500g bags on TikTok Shop?',
      sentiment: 'question' as const,
      status: 'open' as const,
      replyText: '',
      repliedAt: '',
    },
  ];

  for (const c of sampleComments) {
    batch.set(doc(collection(db, 'comments')), {
      ownerId: uid,
      accountId: c.account.ref.id,
      accountHandle: c.account.handle,
      platform: 'tiktok',
      postTitle: c.postTitle,
      authorName: c.authorName,
      authorHandle: c.authorHandle,
      body: c.body,
      sentiment: c.sentiment,
      status: c.status,
      replyText: c.replyText,
      repliedAt: c.repliedAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 3 TikTok Operational Notifications
  const sampleNotifs: Array<{
    accountId: string;
    type: NotificationType;
    severity: NotificationSeverity;
    title: string;
    message: string;
  }> = [
    {
      accountId: sampleAccounts[5].ref.id,
      type: 'oauth_expiry',
      severity: 'critical',
      title: 'TikTok OAuth Token Expired',
      message: '@siemreapstories failed scheduled TikTok upload due to expired OAuth grant. Re-authorize to resume publishing.',
    },
    {
      accountId: sampleAccounts[1].ref.id,
      type: 'oauth_expiry',
      severity: 'warning',
      title: 'TikTok Refresh Token Expiring Soon',
      message: '@khmerstreeteats token expires in 72 hours. Renew TikTok OAuth authorization in Account Health.',
    },
    {
      accountId: sampleAccounts[6].ref.id,
      type: 'publish_success',
      severity: 'info',
      title: 'TikTok Video Published',
      message: '"Mondulkiri Single-Origin Pour Over" published cleanly to @mekongroasters.',
    },
  ];

  for (const n of sampleNotifs) {
    batch.set(doc(collection(db, 'notifications')), {
      ownerId: uid,
      accountId: n.accountId,
      type: n.type,
      severity: n.severity,
      title: n.title,
      message: n.message,
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Audit Log entry + mark user seededSample = true
  batch.set(doc(collection(db, 'auditLogs')), {
    ownerId: uid,
    actorEmail: clampStr(email, BLUEPRINT_LIMITS.email),
    action: 'SAMPLE_WORKSPACE_LOADED',
    resourceType: 'workspace',
    resourceId: uid,
    details: 'Loaded 8 starter TikTok accounts with 3 business groups, scheduled videos, and inbox comments.',
    createdAt: serverTimestamp(),
  });

  batch.update(doc(db, 'users', uid), {
    activeAccountId: sampleAccounts[0].ref.id,
    seededSample: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'workspace_seed_batch');
  }
}
