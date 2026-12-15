# Security Specification — مُعِين AI

## 1. Data Invariants
1. **User Isolation (PII Protection)**: A `UserProfile` document at `/users/{userId}` can only be created or updated by the verified authenticated owner (`request.auth.uid == userId`), and read (`get`/`list`) only by the owner or the verified admin (`njji876554rf@gmail.com`). Regular users cannot read or list `/users`.
2. **Conversation Ownership**: Every `Conversation` at `/conversations/{conversationId}` must specify `ownerId == request.auth.uid` on creation, and `ownerId` and `createdAt` are immutable thereafter. List queries are strictly enforced via `resource.data.ownerId == request.auth.uid`.
3. **Master Gate Message Isolation**: Every `ChatMessage` at `/conversations/{conversationId}/messages/{messageId}` must verify both `ownerId == request.auth.uid`, `conversationId == path conversationId`, and that the parent `/conversations/{conversationId}` exists and is owned by `request.auth.uid`.
4. **Support Ticket & Live Support Chat RBAC**: Every `SupportTicket` at `/supportTickets/{ticketId}` and `SupportThread` at `/supportThreads/{threadId}` is isolated to `ownerId == request.auth.uid` or the bootstrapped verified admin (`request.auth.token.email == 'njji876554rf@gmail.com' && request.auth.token.email_verified == true`). In `/supportThreads/{threadId}/messages/{messageId}`, `senderRole: 'admin'` strictly requires `isAdmin()`, regular users can only post `senderRole: 'user'` in their own `threadId == request.auth.uid`, and `attachmentDataUrl` is strictly bounded to `<= 520000` chars.
5. **Platform Ratings & Feedback RBAC**: `/platformRatings/{ratingId}` stores public non-PII star ratings (`1..5`) keyed by `ratingId == request.auth.uid` so each verified user can write/update only their own rating (and admin can moderate/delete). `/feedbackEntries/{entryId}` stores private user suggestions and complaints isolated to `ownerId == request.auth.uid || isAdmin()`, with admin-only `status` and `adminNote` updates.
6. **Platform Announcements & Banners RBAC**: `/platformAnnouncements/{announcementId}` allows public `get`/`list` ONLY when `existing().isActive == true` (or `isAdmin()`), while all `create`, `update`, and `delete` operations are restricted exclusively to `isAdmin()`.
7. **Temporal & Volumetric Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`. All strings and arrays enforce strict max sizes.

## 2. The Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/users/uid1` or `/supportThreads/uid1`.
2. Unverified email (`email_verified: false`) attempting to create a conversation, support ticket, or support chat message.
3. User A creating `/users/userB` or `/supportThreads/userB` with `uid: userA` (path-uid mismatch).
4. User A adding an unapproved ghost field `isAdmin: true` to `/users/userA`.
5. User A creating a conversation or support thread with `ownerId: "userB"` (identity spoofing).
6. User A listing `/conversations`, `/supportTickets`, or `/supportThreads` without scoping to their own `ownerId`.
7. User A updating `ownerId`, `userEmail`, or `createdAt` on an existing conversation, ticket, or support thread.
8. User A forging a past/future `createdAt` timestamp instead of `request.time`.
9. User A creating a message inside User B's conversation or support thread (`Master Gate` bypass).
10. User A injecting an oversized 2KB document ID (path ID poisoning) or >520KB attachment payload.
11. Non-admin User A writing `adminReply`, `senderRole: "admin"`, or spoofing admin email with `email_verified: false`.
12. User A writing to an unlisted collection `/admin/config` (default-deny catch-all).
