# Security Specification — Tornea

## 1. Data Invariants
1. **Public Catalog vs Private PII Split**: `/events/{eventId}` and `/events/{eventId}/teams/{teamId}` contain zero phone numbers or email addresses so visitors can freely search events and view participating teams without exposing personal contact data.
2. **Isolated PII**: `/events/{eventId}/teamContacts/{teamId}` stores phone, email, and private notes and is readable strictly by the team registrant (`registeredByUid`) or the event organizer (`eventOwnerId`).
3. **Verified Identity & Immutability**: Every write requires `request.auth != null && request.auth.token.email_verified == true`. Ownership fields (`ownerId`, `registeredByUid`, `eventOwnerId`, `userId`) and `createdAt` are immutable after creation.
4. **Atomic Team Split**: Creating a team roster doc requires creating its companion `teamContacts` doc in the same atomic batch (`existsAfter`), and vice versa.
5. **Server Timestamps Only**: `createdAt` and `updatedAt` must equal `request.time`.
6. **Strict Schema & Bounds**: Every create validates `hasAll` + `hasOnly`, every string enforces `.size()`, every list enforces max length and element-0 typing, and every ID path variable enforces `isValidId()`.
7. **Terminal State Protection**: Cancelled events reject subsequent edits.

## 2. Dirty Dozen Malicious Payloads
1. Create event with spoofed `ownerId` != `request.auth.uid`.
2. Create event with extra shadow field `{ isFeatured: true }`.
3. Create event with `title` length > 100 chars (DoW poisoning).
4. Create event with client-forged `createdAt` != `request.time`.
5. Update someone else's event title or status.
6. Read `/events/{eventId}/teamContacts/{teamId}` as an unrelated signed-in user (PII leak test).
7. Read `/events/{eventId}/teamContacts/{teamId}` unauthenticated.
8. Create a team roster doc without its matching `teamContacts` doc (sync break).
9. Create a `teamContacts` doc with a forged `eventOwnerId` not matching parent event's `ownerId`.
10. Update `events/{eventId}` as non-owner changing `registeredCount` by +5 instead of +1.
11. Read `/registrationsByUser/{otherUid}/items` as a different authenticated user.
12. Create a team with unverified email (`email_verified: false`).
