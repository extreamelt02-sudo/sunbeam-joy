/**
 * Security Rule Verification Cases (Dirty Dozen Payloads)
 * Maps each adversarial payload from security_spec.md to its expected Firestore rule rejection.
 */

export interface AdversarialCase {
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedOutcome: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_CASES: AdversarialCase[] = [
  {
    name: 'Unauthenticated Read/Write',
    path: '/users/user1',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'request.auth == null fails isSignedIn() and isVerifiedUser().',
  },
  {
    name: 'Unverified Email Spoofing',
    path: '/chatRooms/room1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'request.auth.token.email_verified == false fails isVerifiedUser().',
  },
  {
    name: 'Cross-User Profile Hijack',
    path: '/users/user1',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Authenticated uid user2 != user1 fails isOwner(user1).',
  },
  {
    name: 'Shadow Field Injection on Profile',
    path: '/users/user1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Extra field isAdmin fails data.keys().hasOnly(...) in isValidUserProfile.',
  },
  {
    name: 'Timestamp Spoofing',
    path: '/users/user1',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Modified createdAt or client-forged updatedAt != request.time is rejected.',
  },
  {
    name: 'ID Poisoning',
    path: '/chatRooms/bad_id_longer_than_128_chars',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'isValidId(roomId) enforces ^[a-zA-Z0-9_\\-]+$ and size <= 128.',
  },
  {
    name: 'Unbounded Array Exhaustion',
    path: '/users/user1',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'recentCheckInDates.size() > 14 fails isValidUserProfile.',
  },
  {
    name: 'Non-Member Chat Snooping',
    path: '/chatRooms/room1/messages',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Missing /chatRooms/room1/members/{uid} fails Master Gate exists(...).',
  },
  {
    name: 'Non-Member Chat Injection',
    path: '/chatRooms/room1/messages/msg1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Missing /chatRooms/room1/members/{uid} fails Master Gate exists(...).',
  },
  {
    name: 'Sender Impersonation',
    path: '/chatRooms/room1/messages/msg2',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'senderId != request.auth.uid fails isValidChatMessage.',
  },
  {
    name: 'Member Impersonation',
    path: '/chatRooms/room1/members/user1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'uid user2 != memberId user1 fails isOwner(memberId).',
  },
  {
    name: 'Blanket Room Update',
    path: '/chatRooms/room1',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    reason: 'Non-creator changing name fails affectedKeys().hasOnly(["memberCount", "updatedAt"]).',
  },
];
