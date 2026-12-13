// Reference verification test suite for the Dirty Dozen security invariants.
// Run against Firebase Emulator Suite (@firebase/rules-unit-testing) when testing locally.

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated user profile access', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email creating conversation or support ticket', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'User A writing to User B profile path', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow field isAdmin on UserProfile', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Conversation or SupportTicket ownerId spoofing', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Unscoped conversation or supportTickets list query by non-admin', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Mutating immutable ownerId, userEmail, or createdAt', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Forged client timestamp != request.time', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Cross-tenant message injection into foreign conversation', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Oversized or invalid character document ID', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Non-admin writing adminReply or unverified email spoofing admin', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Write to unlisted collection /admin/config', expected: 'PERMISSION_DENIED' },
] as const;
