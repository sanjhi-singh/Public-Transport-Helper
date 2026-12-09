# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Isolation (`users/{userId}`)**: Only an authenticated user whose `request.auth.uid == userId` may create, read, or update their profile document. Listing `/users` is strictly denied (`allow list: if false`) to prevent PII scraping.
2. **Ownership Integrity (`travelHistory/{tripId}`, `bookings/{bookingId}`)**: Every document must carry `uid == request.auth.uid`. Queries (`list`) must evaluate `resource.data.uid == request.auth.uid`.
3. **Manual vs. Booking Separation**:
   - Manual trips (`trip_source == 'Manual'`) must have `booking_id == null`.
   - Booking trips (`trip_source == 'Booking'`) must reference an existing booking document (`existsAfter(/databases/$(database)/documents/bookings/$(incoming().booking_id))`) on creation, and cannot be directly modified or deleted by the client (`update` only permitted synchronously when cancelling the parent booking).
4. **Temporal & Field Immutability**: `uid`, `trip_id`, `booking_id`, `trip_source`, and `created_at` are immutable once created. `created_at` and `updated_at` must equal `request.time`.
5. **Terminal State Protection**: Cancelled bookings (`booking_status == 'Cancelled'`) cannot transition back to `Confirmed` or `Completed`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated `get` on `/users/userA`.
2. Authenticated User B reading `/users/userA` (PII cross-user read).
3. Authenticated User B listing `/users` (blanket list scrape).
4. User A creating `/users/userA` with a ghost field `{"isAdmin": true}` (Shadow Write).
5. User A creating `/users/userA` with `uid: "userB"` (Identity Spoofing).
6. User A updating `/users/userA` to change `created_at` or `uid` (Immortal Field tampering).
7. User A writing a 2,000-character string into `full_name` or invalid `tripId` path (Resource Poisoning).
8. User A creating a `Manual` trip with a forged `booking_id: "FAKE-123"`.
9. User A creating a `Booking` trip directly in `travelHistory` without creating the linked `bookings/{bookingId}` document in the same batch (`existsAfter` check).
10. User B reading, updating, or deleting User A's `travelHistory` or `bookings` document.
11. User A deleting or directly editing `destination` on a `Booking`-sourced `travelHistory` document.
12. User A mutating a `Cancelled` booking back to `Confirmed` (Terminal State Bypass).
