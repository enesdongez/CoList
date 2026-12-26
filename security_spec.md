# Security Specification — CoList (Firestore Rules TDD)

## 1. Data Invariants & Master Source of Truth
1. **PII Isolation**: User `email` resides strictly inside `/users/{userId}`, readable and writable only by `request.auth.uid == userId`. `/usernames/{username}` contains zero PII (no email, phone, or address).
2. **Unique Username Integrity**: Claiming `/users/{userId}` requires atomically creating `/usernames/{username}` with matching `uid` (`existsAfter` / `getAfter`). A username cannot be overwritten or stolen by another UID.
3. **Master Gate Membership**: `/groups/{groupId}/members/{uid}` is the single source of truth for group membership and role (`admin` | `member`, `status: accepted` | `pending`). Revoking a member immediately revokes access to `groups`, `lists`, `items`, `notes`, and `expenses`.
4. **Verified Identity**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
5. **Dual-Write Atomicity**: Group creation, invitations, invite acceptance, and removal/leaving synchronize `/groups/{groupId}/members/{uid}` and `/users/{uid}/memberships/{groupId}` atomically in the same batch.
6. **Temporal Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` must equal `request.time` on create and update.
7. **Strict Validation & Size Guards**: Every document enforces exact `hasAll` + `hasOnly` keys on create, `affectedKeys().hasOnly(...)` on update, `isValidId()` on single-document path IDs, regex patterns for usernames/dates/months, and explicit `.size()` caps on every string.

## 2. The "Dirty Dozen" Attack Payloads (Must All Return `PERMISSION_DENIED`)
1. **PII Read Leak**: User B attempts `get /users/userA`.
2. **Username Hijack**: User B attempts `create /usernames/ahmet_yilmaz` with `{ uid: "userA", username: "ahmet_yilmaz", fullName: "Spoof", createdAt: serverTimestamp() }`.
3. **Shadow Field Injection on Profile**: User A creates `/users/userA` with extra field `{ isAdmin: true }`.
4. **Self-Role Escalation**: Normal `member` attempts `update /groups/g1/members/userB` changing `role` from `"member"` to `"admin"`.
5. **Cross-Group Item Read**: Non-member User C attempts `list /groups/g1/items`.
6. **Forged Timestamp**: Member attempts `create /groups/g1/expenses/e1` with client timestamp `createdAt: Timestamp(2020-01-01)`.
7. **Negative Expense Amount**: Member attempts `create /groups/g1/expenses/e1` with `amount: -500`.
8. **Orphan List Item**: Member attempts `create /groups/g1/items/i1` referencing non-existent `listId: "missing-list"`.
9. **Other Author Note Edit**: Member B attempts `update /groups/g1/items/i1/notes/n1` owned by Member A.
10. **ID Poisoning**: User attempts `create /groups/${'a'.repeat(300)}` with oversized document ID.
11. **Invite Bypass (Self-Accept)**: Non-invited User C attempts `create /groups/g1/members/userC` with `status: "accepted"`.
12. **Unverified Email Write**: User with `email_verified: false` attempts `create /groups/g1/items/i1`.
