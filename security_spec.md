# Sunbeam Firestore Security Specification

## 1. Data Invariants
1. **Owner-Only Profile Isolation**: A `UserProfile`, `UserBookmark`, and `JoinedRoom` under `/users/{userId}` can only be read, created, updated, or deleted by the authenticated, email-verified user whose `uid == userId`.
2. **Master Gate for Group Chat**: A `ChatMessage` under `/chatRooms/{roomId}/messages/{messageId}` cannot exist without a valid parent `ChatRoom` AND an active `RoomMember` record for `request.auth.uid`. Leaving a room removes the `RoomMember` record and immediately revokes message read/write access.
3. **Atomic Room Creation & Membership Sync**: Creating a `ChatRoom` must initialize `memberCount == 1` and `creatorId == request.auth.uid`, and joining/leaving a room updates `RoomMember`, `JoinedRoom`, and `ChatRoom.memberCount` atomically.
4. **Immutable Ownership & Server Timestamps**: `uid`, `creatorId`, `senderId`, `userId`, and `createdAt`/`joinedAt` are immutable once written and must match `request.time` on creation.
5. **Bounded Payloads**: Every string and array is strictly bounded (`displayName <= 50`, `bio <= 160`, `text <= 500`, `recentCheckInDates <= 14`, `todayActivities <= 3`), and every document ID matches `^[a-zA-Z0-9_\-]+$` with length `<= 128`.

## 2. The Dirty Dozen Adversarial Payloads
1. **Unauthenticated Read/Write**: Attempting to read `/users/u1` or post to `/chatRooms/r1/messages/m1` with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoofing**: Attempting to create `/chatRooms/r1` with `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
3. **Cross-User Profile Hijack**: User `u2` attempting `get` or `update` on `/users/u1` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Profile**: Creating `/users/u1` with an extra ghost key `{ ..., "isAdmin": true }` -> `PERMISSION_DENIED`.
5. **Streak / Timestamp Spoofing**: Updating `/users/u1` with client-forged `createdAt` different from `existing().createdAt` or `updatedAt != request.time` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Creating `/chatRooms/` with a 500-character or invalid-character ID `bad/../../id` -> `PERMISSION_DENIED`.
7. **Unbounded Array Exhaustion**: Updating `/users/u1` with `recentCheckInDates` containing 20 strings -> `PERMISSION_DENIED`.
8. **Non-Member Chat Snooping**: User `u2` (not in `/chatRooms/r1/members/u2`) attempting `list` or `get` on `/chatRooms/r1/messages` -> `PERMISSION_DENIED`.
9. **Non-Member Chat Injection**: User `u2` attempting `create` on `/chatRooms/r1/messages/m9` without membership -> `PERMISSION_DENIED`.
10. **Sender Impersonation**: Member `u1` creating a message in `/chatRooms/r1/messages/m2` with `senderId: "u2"` -> `PERMISSION_DENIED`.
11. **Member Impersonation**: User `u2` creating `/chatRooms/r1/members/u1` or `/chatRooms/r1/members/u2` with `userId: "u1"` -> `PERMISSION_DENIED`.
12. **Blanket Room Update**: Member `u1` updating `ChatRoom.name` or `ChatRoom.creatorId` when only `memberCount` increment/decrement is permitted for non-creators -> `PERMISSION_DENIED`.
