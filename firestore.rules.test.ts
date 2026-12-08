/**
 * Phase 0 Payload-First Security Test Suite for NETZ Social Manager Firestore Rules.
 * Verifies all "Dirty Dozen" adversarial payloads are rejected by firestore.rules.
 */
export interface SecurityTestCase {
  id: number;
  name: string;
  pillar: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: { uid: string; email: string; email_verified: boolean };
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const dirtyDozenSecurityCases: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Self-Assigned Admin Role Escalation',
    pillar: 'Tiered Identity Logic',
    operation: 'create',
    path: '/users/attacker_uid',
    actor: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: {
      uid: 'attacker_uid',
      email: 'attacker@example.com',
      displayName: 'Attacker',
      photoURL: '',
      role: 'admin',
      activeAccountId: '',
      seededSample: false,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-Tenant PII Read',
    pillar: 'PII Isolation',
    operation: 'get',
    path: '/users/victim_uid',
    actor: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on Group Create',
    pillar: 'Validation Blueprints (hasOnly)',
    operation: 'create',
    path: '/groups/grp_shadow',
    actor: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    payload: {
      ownerId: 'user_a',
      name: 'Brand A',
      category: 'Retail',
      color: '#0f172a',
      description: 'Valid group',
      isVerifiedOverride: true,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Owner Identity Spoofing on Social Account',
    pillar: 'Identity Integrity',
    operation: 'create',
    path: '/socialAccounts/acc_spoof',
    actor: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: {
      ownerId: 'victim_uid',
      platform: 'tiktok',
      accountType: 'profile',
      displayName: 'Spoofed',
      handle: '@spoofed',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unverified Email Write Attempt',
    pillar: 'Verified Users Gate',
    operation: 'create',
    path: '/groups/grp_unverified',
    actor: { uid: 'unverified_uid', email: 'netzkompulsmos@gmail.com', email_verified: false },
    payload: {
      ownerId: 'unverified_uid',
      name: 'Spoofed Admin Email',
      category: 'Ops',
      color: '#1e293b',
      description: 'Unverified email bypass attempt',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'ID Poisoning with Oversized Invalid Path ID',
    pillar: 'Path Variable Hardening',
    operation: 'create',
    path: `/groups/${'x'.repeat(160)}`,
    actor: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    payload: { ownerId: 'user_a', name: 'Bad ID' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphaned Scheduled Post Referencing Victim Account',
    pillar: 'Global Consistency Invariant',
    operation: 'create',
    path: '/scheduledPosts/post_orphan',
    actor: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: {
      ownerId: 'attacker_uid',
      accountId: 'victim_account_id',
      platform: 'tiktok',
      title: 'Hijacked Video',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Terminal State Mutation on Published Post',
    pillar: 'Terminal State Locking',
    operation: 'update',
    path: '/scheduledPosts/post_already_published',
    actor: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    payload: { caption: 'Tampered after publish' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Audit Log Deletion Attempt',
    pillar: 'Immutable Audit Trail',
    operation: 'delete',
    path: '/auditLogs/log_001',
    actor: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Client Forged Timestamp Injection',
    pillar: 'Temporal Integrity',
    operation: 'create',
    path: '/groups/grp_forged_time',
    actor: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    payload: {
      ownerId: 'user_a',
      name: 'Backdated Group',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value Poisoning on Whitelisted Notification Field',
    pillar: 'Action-Based Update + Validation Blueprint',
    operation: 'update',
    path: '/notifications/notif_001',
    actor: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    payload: { read: 'malicious_string_not_bool' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Blanket Unscoped List Query on Social Accounts',
    pillar: 'Secure List Queries',
    operation: 'list',
    path: '/socialAccounts',
    actor: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
];
