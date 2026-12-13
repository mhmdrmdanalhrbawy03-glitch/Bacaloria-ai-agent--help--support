# Security Specification — مُعِين AI

## 1. Data Invariants
1. **User Isolation (PII Protection)**: A `UserProfile` document at `/users/{userId}` can only be created or updated by the verified authenticated owner (`request.auth.uid == userId`), and read (`get`/`list`) only by the owner or the verified admin (`njji876554rf@gmail.com`). Regular users cannot read or list `/users`.
2. **Conversation Ownership**: Every `Conversation` at `/conversations/{conversationId}` must specify `ownerId == request.auth.uid` on creation, and `ownerId` and `createdAt` are immutable thereafter. List queries are strictly enforced via `resource.data.ownerId == request.auth.uid`.
3. **Master Gate Message Isolation**: Every `ChatMessage` at `/conversations/{conversationId}/messages/{messageId}` must verify both `ownerId == request.auth.uid`, `conversationId == path conversationId`, and that the parent `/conversations/{conversationId}` exists and is owned by `request.auth.uid`.
4. **Support Ticket & Admin RBAC**: Every `SupportTicket` at `/supportTickets/{ticketId}` is isolated to `ownerId == request.auth.uid` or the bootstrapped verified admin (`request.auth.token.email == 'njji876554rf@gmail.com' && request.auth.token.email_verified == true`). Only the verified admin can list all tickets, write `adminReply`/`repliedByEmail`, change status to `replied`, or delete tickets. Regular users cannot set `adminReply`, forge `userEmail`, or list other users' tickets.
5. **Temporal & Volumetric Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`. All strings and arrays enforce strict max sizes.

## 2. The Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/users/uid1`.
2. Unverified email (`email_verified: false`) attempting to create a conversation or support ticket.
3. User A creating `/users/userB` with `uid: userA` (path-uid mismatch).
4. User A adding an unapproved ghost field `isAdmin: true` to `/users/userA`.
5. User A creating a conversation with `ownerId: "userB"` (identity spoofing).
6. User A listing `/conversations` or `/supportTickets` without scoping to their own `ownerId`.
7. User A updating `ownerId` or `createdAt` on an existing conversation or ticket (immortal field tampering).
8. User A forging a past/future `createdAt` timestamp instead of `request.time`.
9. User A creating a message inside User B's conversation (`Master Gate` bypass).
10. User A injecting an oversized 2KB document ID (path ID poisoning).
11. Non-admin User A writing `adminReply` or `status: "replied"` on a support ticket, or spoofing admin email with `email_verified: false`.
12. User A writing to an unlisted collection `/admin/config` (default-deny catch-all).
