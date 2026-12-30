# Kinetic Edu Firestore Security Specification

## Data Invariants
1. **Default Deny**: No collection is accessible unless explicitly matched and permitted.
2. **PII Isolation**: `families`, `bookings`, and `merchRequests` contain parent email addresses and child nicknames. `get` and `list` are strictly restricted to the document's `ownerId == request.auth.uid` or verified admin.
3. **Verified Identity & Email Ownership**: All writes and deletes require `request.auth != null && request.auth.token.email_verified == true`. Creating `families`, `bookings`, or `merchRequests` requires `incoming().email == request.auth.token.email` to prevent email spoofing.
4. **No Self-Assigned Admin**: Users can never inject `role`/`isAdmin` shadow fields into `/families/{uid}`. Admin privileges derive strictly from verified bootstrap admin email match (`dhoscovi@gmail.com` with `email_verified == true`).
5. **Atomic Seat Counting**: Creating a booking at `/bookings/{bookingId}` requires `exists(/sessions/{sessionId})`, deterministic ID `sessionId + '_' + uid`, `status == 'confirmed'`, and `getAfter(/sessions/{sessionId}).data.bookedCount == get(/sessions/{sessionId}).data.bookedCount + 1` (and `bookedCount <= capacity`). Non-admins can only increment `bookedCount` by +1 when creating a booking or decrement by -1 when cancelling their own booking.
6. **Immutable Ownership, Timestamps & Bounded Queries**: `ownerId` and `createdAt` cannot change after creation; `createdAt == request.time` on create, `updatedAt == request.time` on update. All collection `list` rules enforce `request.query.limit <= 100` to prevent unbounded collection scrapes.

7. **Parent Consent First**: `/families/{uid}` can only be created with `consentVersion` (string) and `consentAt == request.time`, after the parent ticks the consent boxes in the portal. A profile made before the consent step can add consent once. Creating bookings, assignments or merch requests requires a family profile that holds consent (`hasConsent()`).
8. **Booking Paused**: `bookingOpen()` returns `false`, so no booking can be created and no seat count can rise until the launch gate checklist is done. Cancelling an existing booking still works.
9. **Avatars Are Cartoons, Kept Private**: `/avatars/{uid}` holds one small image (a `data:image/...;base64` string of at most 140,000 characters) with `cartoonConfirmed == true`. Only the parent and the admin can read it, only a parent with consent (`hasConsent()`) can write it, and the parent can delete it at any time.

## Dirty Dozen Adversarial Payloads
1. **Self-Admin Shadow Field**: Create `/families/{uid}` with extra field `isAdmin: true` → DENIED (`hasOnly` check).
2. **Identity Spoofing**: Create `/bookings/slot1_other` with `ownerId: otherUid` → DENIED (`ownerId == request.auth.uid` + deterministic ID).
3. **Email Spoofing**: Call admin route with `email: 'dhoscovi@gmail.com'` and `email_verified: false` → DENIED (`email_verified == true`).
4. **Overbook Jump**: Update `/sessions/slot1` setting `bookedCount: 999` → DENIED (`bookedCount <= capacity` and `+/- 1` delta).
5. **Free Slot Tampering**: Non-admin updates `/sessions/slot1` changing `priceLabel: '$0'` → DENIED (`affectedKeys().hasOnly(['bookedCount', 'status', 'updatedAt'])`).
6. **PII Cross-Read**: Signed-in parent B runs `get('/families/' + parentA)` → DENIED (`isOwner` check).
7. **Unbounded Query Scrape**: Signed-in parent runs `list('/bookings')` without `where('ownerId', '==', uid)` → DENIED (`resource.data.ownerId == request.auth.uid || isAdmin()`).
8. **ID Poisoning**: Write `/assignments/<200-char junk with spaces>` → DENIED (`isValidId` regex + `<= 128`).
9. **Terminal State Bypass**: Re-open a `'cancelled'` booking as non-admin → DENIED (`existing().status != 'cancelled'`).
10. **Ghost Merch Field**: Create `/merchRequests/req1` with `discount: 100` → DENIED (`hasOnly` check).
11. **Value Poisoning**: Update `/assignments/doc1` with `score: "one million"` or `score: 999` → DENIED (type `int` and `score <= total`).
12. **Client Timestamp Forgery**: Create `/families/{uid}` with backdated `createdAt` → DENIED (`createdAt == request.time`).
