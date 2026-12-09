# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants

1. **Single Summary Counter Document (`portfolioStats/porfolio`)**:
   - Only document ID `'porfolio'` is readable or writable inside `/portfolioStats/{statId}`.
   - Initial creation MUST set `totalClicks == 1` and `lastClickedAt == request.time`.
   - Updates MUST ONLY modify `['totalClicks', 'lastClickedAt', 'lastClickHour', 'lastClickDay', 'lastClickMonth', 'lastClickYear']`, MUST increment `totalClicks` strictly by `+ 1` (`incoming().totalClicks == existing().totalClicks + 1`), and MUST use `lastClickedAt == request.time`.
   - Deleting `portfolioStats/porfolio` or listing `/portfolioStats` is strictly forbidden.
2. **Atomic Immutable Click Events (`portfolioClicks/{clickId}`)**:
   - Every click document MUST have a valid ID (`^[a-zA-Z0-9_\-]+$`, `1..128` chars), strict schema (`hasAll` + `hasOnly`), `clickedAt == request.time`, valid calendar/clock bounds (`hour` 0..23, `minute` 0..59, `day` 1..31, `month` 1..12, `year` 2026..2100), `formattedDate` matching `^[0-9]{2}/[0-9]{2}/[0-9]{4} [0-9]{2}:[0-9]{2}$`, and `source == 'portfolio-button'`.
   - Every click creation MUST happen atomically in the same batch that creates or updates `/portfolioStats/porfolio` at `request.time` (`getAfter(...).data.lastClickedAt == request.time`), preventing orphan click logs or unsynchronized counter states.
   - Click logs are append-only: `update` and `delete` are strictly forbidden.
   - List queries on `/portfolioClicks` are explicitly gated on `resource.data.source == 'portfolio-button'`.
3. **Authenticated Customer Checkout Orders (`orders/{orderId}`)**:
   - Every order document MUST be created by a signed-in user (`request.auth != null`) with `incoming().userId == request.auth.uid`, valid ID (`isValidId(orderId)`), strict schema (`hasAll` + `hasOnly`), `createdAt == request.time`, `status == 'confirmed'`, bounded `items` (`1..30` map items), bounded string lengths on all customer PII (`customerEmail`, `customerName`, `phone`, `address`, `notes`), and positive `totalPrice`/`itemCount`.
   - PII Isolation & Secure List Queries: `get` and `list` on `/orders/{orderId}` are strictly owner-only (`isSignedIn() && existing().userId == request.auth.uid`).
   - Orders are immutable once created (`allow update, delete: if false`).
4. **No PII in Portfolio Tracking**: `portfolioStats` and `portfolioClicks` do not store emails, IP addresses, user agents, or personal identifiers.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)

1. **Counter Inflation (`portfolioStats/porfolio` create)**: `{ totalClicks: 9999, lastClickedAt: serverTimestamp(), lastClickHour: 12, lastClickDay: 3, lastClickMonth: 12, lastClickYear: 2026 }` -> Denied (`totalClicks != 1`).
2. **Counter Jump / Reset (`portfolioStats/porfolio` update)**: `{ totalClicks: existing + 50, lastClickedAt: serverTimestamp(), ... }` -> Denied (`totalClicks != existing + 1`).
3. **Counter Decrement (`portfolioStats/porfolio` update)**: `{ totalClicks: existing - 1, lastClickedAt: serverTimestamp(), ... }` -> Denied.
4. **Shadow / Ghost Field Injection (`portfolioStats/porfolio`)**: Adding `{ isAdmin: true }` or `{ extraField: "hack" }` -> Denied by `keys().hasOnly(...)` & `affectedKeys().hasOnly(...)`.
5. **Arbitrary Doc ID Creation (`portfolioStats/evil-doc`)**: Writing to any ID other than `'porfolio'` -> Denied (`statId == 'porfolio'`).
6. **Client-Forged Timestamp (`portfolioClicks/{id}`)**: Providing a past/future client `Date` instead of `serverTimestamp()` (`clickedAt != request.time`) -> Denied.
7. **Orphan Click Without Counter Sync (`portfolioClicks/{id}`)**: Creating a `portfolioClicks` document outside an atomic batch with `portfolioStats/porfolio` -> Denied by `getAfter(...)`.
8. **Out-of-Range Hour/Month (`portfolioClicks/{id}`)**: `{ hour: 29, month: 15, ... }` -> Denied by range validation.
9. **Resource Poisoning via Oversized ID (`portfolioClicks/AAAA...1500chars`)**: Document ID violating `isValidId()` -> Denied.
10. **Payload Poisoning via Long `formattedDate` (`portfolioClicks/{id}`)**: 10KB string in `formattedDate` -> Denied by regex & `.size()` limit.
11. **Mutating or Deleting Immutable Click Log (`portfolioClicks/{id}`)**: `updateDoc` or `deleteDoc` on an existing click log -> Denied (`allow update, delete: if false`).
12. **Catch-All Unlisted Collection Write (`/users/attacker`)**: Any read/write outside `portfolioStats` and `portfolioClicks` -> Denied by default-deny catch-all.
