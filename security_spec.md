# NETZ Social Manager Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every `groups`, `socialAccounts`, `scheduledPosts`, `comments`, `notifications`, and `auditLogs` document MUST belong to `ownerId == request.auth.uid` (or be accessed by a verified admin).
2. **PII Isolation**: `/users/{userId}` documents contain user email addresses and can ONLY be read by the matching `userId == request.auth.uid` or a verified admin. Listing `/users` is restricted to admins only.
3. **Referential Integrity**:
   - A `socialAccounts` record with a non-empty `groupId` MUST reference an existing group owned by `request.auth.uid`.
   - A `scheduledPosts` or `comments` record MUST reference an existing `socialAccounts` document owned by `request.auth.uid`.
4. **Terminal State Locking**: Once a `scheduledPosts` document reaches `status == 'published'`, non-admin updates are permanently rejected.
5. **Immutable Audit Logs**: `auditLogs` are append-only; `update` and `delete` are strictly forbidden for all users, and `actorEmail` must match `request.auth.token.email`.
6. **Privilege Escalation Prevention**: Users cannot self-assign `role: 'admin'` on `/users/{userId}` creation or mutate `role` during updates.
7. **Temporal Integrity**: `createdAt` and `updatedAt` MUST match `request.time` (Firestore `serverTimestamp()`), and `createdAt` + `ownerId` are immutable after creation.
8. **Zero Raw OAuth Secrets in Firestore**: OAuth access/refresh tokens stay encrypted in server-side AES-256-GCM memory/vault; Firestore only stores non-secret `tokenFingerprint` and expiry metadata.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Assigned Admin Role**: `POST /users/uid_attacker` with `{ role: "admin" }` from non-admin account.
2. **Cross-Tenant PII Read**: `GET /users/uid_victim` authenticated as `uid_attacker`.
3. **Shadow Field Injection**: `CREATE /groups/grp_1` including extra ghost field `isEnterpriseUnlimited: true`.
4. **Identity Spoofing on Account Creation**: `CREATE /socialAccounts/acc_1` with `ownerId: "uid_victim"` while signed in as `uid_attacker`.
5. **Unverified Email Write**: `CREATE /groups/grp_2` with `email_verified: false`.
6. **ID Poisoning Attack**: `CREATE /groups/<200-char-junk-id-with-slashes>` violating `isValidId()`.
7. **Orphaned Scheduled Post**: `CREATE /scheduledPosts/post_1` pointing to `accountId: "acc_belonging_to_victim"`.
8. **Terminal State Mutation**: `UPDATE /scheduledPosts/post_published` changing `caption` after `status == "published"`.
9. **Immutable Audit Log Tampering**: `UPDATE` or `DELETE /auditLogs/log_1` by the log owner.
10. **Client Timestamp Forgery**: `CREATE /groups/grp_3` with client-forged `createdAt` timestamp instead of `request.time`.
11. **Value Poisoning on Whitelisted Update Field**: `UPDATE /notifications/notif_1` setting `read: "yes_string"` instead of boolean.
12. **Blanket List Scraping**: `LIST /socialAccounts` without filtering `where('ownerId', '==', uid)`.
