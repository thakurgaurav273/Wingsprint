# WingSprint — API Specification

> Status: **M0 implemented** (`/api/v1` prefix, auth guards, validation, error envelope); later sections remain proposals · updated 2026-12-05
> Backend: NestJS 11, JSON over HTTPS. All example values are synthetic.

## 1. Conventions

"Now" = what the code does after M0 (verified by `npm run test:e2e`). "Target" = still to be built.

| Topic | Now (after M0) | Target |
|---|---|---|
| Base path | `/api/v1` global prefix. The old unprefixed paths were removed in the same change, since the frontend moved at the same time | same |
| Resource naming | still mixed singular (`/flight`, `/hotel`, `/user`) and plural (`/airports`) | plural nouns, kebab-case (`/flights`, `/hotels`, `/wishlists`) — M1–M3 |
| Auth | Global guards: rate limit → JWT → roles. Every route needs a Bearer token unless marked `@Public()`; admin routes use `@Roles(ADMIN)`. The user is reloaded on each request, so deactivated users are rejected at once | + refresh-token cookie (deferred, see PROJECT_STATUS) |
| Validation | Global `ValidationPipe` (whitelist, forbid unknown fields, transform) | same |
| Rate limits | `THROTTLE_LIMIT`/min globally; `AUTH_THROTTLE_LIMIT`/min on login and register | same |
| Money | decimal numbers (returned as strings), implied currency | `{ "amountPaise": 459900, "currency": "INR" }` — M3 |
| Dates | mixed | ISO-8601 throughout — M1 |
| Pagination | none | `?page=1&pageSize=20` → `{ items, page, pageSize, total }` — M1 |
| Idempotency | none | `Idempotency-Key` header on booking/payment mutations — M3 |
| Errors | Envelope `{ statusCode, error, code, message, details?, requestId }`. 5xx responses never leak internals. Postgres unique/FK violations → 409, invalid input syntax → 400 | same |
| Request id | `X-Request-Id` accepted (if well-formed) or generated, and returned on every response | same |
| Security headers | `helmet` defaults; CORS allow-list from `CORS_ORIGINS` | same |

Error codes in use now: `VALIDATION_FAILED`, `BAD_REQUEST`, `UNAUTHORIZED`, `INVALID_CREDENTIALS`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `NOT_IMPLEMENTED`, `DB_UNAVAILABLE`, `INTERNAL_ERROR`, plus domain codes `EMAIL_TAKEN`, `USERNAME_TAKEN`, `INVALID_DATES`, `CHECKIN_IN_PAST`, `INVALID_DATE_RANGE`, `STAY_TOO_LONG`, `ROOM_COUNT_EXCEEDED`.
Planned: `OFFER_EXPIRED`, `OFFER_PRICE_CHANGED`, `INSUFFICIENT_INVENTORY`, `INVALID_STATE_TRANSITION`, `IDEMPOTENCY_KEY_REUSED`, `PAYMENT_VERIFICATION_FAILED`, `PROVIDER_UNAVAILABLE`.

---

## 2. Current endpoints (after M0)

All paths are under `/api/v1`. Auth: **Public** = no token needed; **User** = any signed-in user; **Admin** = role `ADMIN` (`npm run seed:admin -- <email>`).

| Method | Path | Auth | Purpose / notes |
|---|---|---|---|
| GET | `/health` | Public | `{ status: "ok", database: "up" }` after a DB round-trip; 503 `DB_UNAVAILABLE` otherwise; not rate-limited |
| POST | `/auth/register` | Public | Register; 409 `EMAIL_TAKEN` / `USERNAME_TAKEN` (case-insensitive). Never returns the password hash |
| POST | `/auth/login` | Public | 200 → `{ user, accessToken, expiresIn }`. Same 401 message for unknown email and wrong password |
| GET | `/user/me` | User | Current user profile |
| GET | `/user` · `/user/:id` | Admin | List / get users |
| DELETE | `/user/:id` | Admin | 204 |
| GET | `/airports` · `/airports/search?q=&limit=&country=` · `/airports/code/:code` · `/airports/country/:country` · `/airports/nearby?lat=&lng=&radius=` · `/airports/:id` | Public | Search is parameterized (SQL injection fixed, regression-tested); `limit` ≤ 50; `nearby` now returns results |
| POST · PATCH · DELETE | `/airports` · `/airports/:id` · `/airports/:id/deactivate` · `/airports/bulk` · `/airports/seed` | Admin | Seed is now POST |
| GET | `/flight` · `/flight/:id` | Public | |
| POST | `/flight/filterFlight` `{origin, destination, departureDate}` | Public | 200; IATA codes validated and upper-cased |
| POST | `/flight/create` · `/flight/recurring-pattern` · `/flight/schedule` · `/flight/seed` | Admin | `effectiveUntil` is optional |
| PATCH · DELETE | `/flight/:id` | Admin | 501 `NOT_IMPLEMENTED` (were placeholder strings) |
| GET | `/hotel/search?city&country&minPrice&maxPrice&minRating&starRating&freeBreakfast&freeParking&freeWifi&sortBy` | Public | Amenity filters and price sorts fixed (were SQL errors); `sortBy` ∈ `recommended`, `price_low`, `price_high`, `rating` |
| GET | `/hotel` · `/hotel/:id` · `/hotel/:id/rooms` | Public | |
| POST · PATCH · DELETE | `/hotel` · `/hotel/:id` · `/hotel/room` · `/hotel/amenity` · `/hotel/seed` | Admin | |
| POST | `/hotel/review` | User | Author taken from the token |
| POST | `/hotel/booking` | User | Owner taken from the token; status `pending` (no payment taken — M3/M4). Validates dates and room/hotel match |
| GET | `/hotel/bookings/me` · `/hotel/booking/:id` | User | Own bookings only (admins see all); others get 404 |
| GET · POST · DELETE | `/hotel/favourites` · `/hotel/favourite` · `/hotel/favourite/:itemType/:itemId` | User | Scoped to the token's user (IDOR fixed) |

Removed in M0: `GET /` (Hello World), `POST /user/create` (duplicate of register), `GET /user/email/:id` (broken), `PATCH /user/:id` (no-op), `GET …/seed` (now POST, Admin), `GET /hotel/bookings/user/:userId` and `/hotel/favourite(s)/:userId…` (replaced by token-scoped routes).

---

## 3. Proposed API (`/api/v1`)

Notation: **Public** = no auth; **User** = any logged-in user (ownership enforced); **Admin** = role ADMIN. Milestone tags (M0…M11) refer to [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md).

### 3.1 Auth & account (M0, M6)

| Method | Path | Auth | Request | Response | Validation / errors |
|---|---|---|---|---|---|
| POST | `/auth/register` | Public | `{ name, email, mobile, password, gender?, age? }` | `201 { user }` | email format; password policy (8–64 chars, upper/lower/digit/symbol); mobile E.164; `409 CONFLICT` for a duplicate email; rate-limited |
| POST | `/auth/login` | Public | `{ email, password }` | `200 { accessToken, expiresIn, user }` + `Set-Cookie: ws_rt` | `401 UNAUTHENTICATED` (generic message); `429` |
| POST | `/auth/refresh` | cookie | — | `200 { accessToken, expiresIn }` + rotated cookie | `401` if missing, revoked or reused |
| POST | `/auth/logout` | User | — | `204`; cookie cleared, token family revoked | |
| POST | `/auth/password/forgot` | Public | `{ email }` | `202` (always) | rate-limited |
| POST | `/auth/password/reset` | Public | `{ token, newPassword }` | `204` | `400` invalid/expired token |
| GET | `/me` | User | — | `{ id, name, email, mobile, role, homeAirportCode, createdAt }` | |
| PATCH | `/me` | User | `{ name?, mobile?, homeAirportCode?, profile? }` | `{ user }` | |
| POST | `/me/password` | User | `{ currentPassword, newPassword }` | `204` | `401` wrong current password |
| GET / POST | `/me/travellers` | User | `{ firstName, lastName, dateOfBirth, gender, nationality, passportNumber?, passportExpiry? }` | list / `201 { traveller }` | DOB in the past; passport expiry in the future |
| PATCH / DELETE | `/me/travellers/:id` | User | partial | `{ traveller }` / `204` | `404` if not owned |

`user` objects **never** include `password`.

### 3.2 Catalogue & discovery (M1, M8)

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/airports/search?q=&limit=10` | Public | `q` ≥ 2 chars, `limit` 1–20; parameterised ranking → `[{ code, name, city, country, timezone, displayText }]` |
| GET | `/destinations?featured=&trending=&page=` | Public | Paginated destination cards |
| GET | `/destinations/:slug` | Public | Detail + nearest airports + sample hotels |
| GET | `/search/suggest?q=` | Public | Mixed results, each tagged `AIRPORT`, `CITY` or `DESTINATION` |

### 3.3 Flights (M1)

**GET `/flights/search`** — Public

| Param | Type | Rules |
|---|---|---|
| `from`, `to` | IATA | 3 letters, must exist, `from ≠ to` |
| `depart` | date | ≥ today, ≤ today + 330 days |
| `return` | date? | ≥ `depart` (present = round trip) |
| `adults` | int | 1–9 |
| `children`, `infants` | int | 0–8; infants ≤ adults; total ≤ 9 |
| `cabin` | enum | `ECONOMY` (default) · `PREMIUM_ECONOMY` · `BUSINESS` · `FIRST` |
| `airlines` | csv | optional filter |
| `minPricePaise`, `maxPricePaise` | int | optional |
| `departWindow` | enum csv | `EARLY_MORNING`, `MORNING`, `AFTERNOON`, `EVENING`, `NIGHT` |
| `stops` | int | 0, 1, 2 (maximum stops) |
| `maxDurationMinutes` | int | optional |
| `sort` | enum | `PRICE` (default) · `DURATION` · `DEPARTURE` |
| `page`, `pageSize` | int | defaults 1 / 20, max 50 |

Response `200` (synthetic example):
```json
{
  "provider": { "id": "demo", "isLive": false, "label": "Demo inventory" },
  "outbound": {
    "items": [{
      "offerId": "eyJ…signed…",
      "expiresAt": "2027-01-02T10:15:00Z",
      "airline": { "code": "XX", "name": "Demo Air", "logoUrl": "/assets/airlines/xx.svg" },
      "flightNumber": "XX-512",
      "segments": [{
        "from": "BLR", "to": "GOI",
        "departAt": "2027-01-10T03:30:00Z", "departLocal": "2027-01-10T09:00", "departTz": "Asia/Kolkata",
        "arriveAt": "2027-01-10T04:45:00Z", "arriveLocal": "2027-01-10T10:15", "arriveTz": "Asia/Kolkata",
        "aircraft": "Airbus A320neo"
      }],
      "durationMinutes": 75, "stops": 0, "cabin": "ECONOMY", "seatsLeft": 7,
      "price": { "perAdultPaise": 459900, "totalPaise": 919800, "currency": "INR" },
      "baggage": { "cabinKg": 7, "checkedKg": 15 },
      "fareRules": { "refundable": false, "changeFeePaise": 250000 }
    }],
    "page": 1, "pageSize": 20, "total": 12,
    "facets": { "airlines": [{ "code": "XX", "count": 5 }], "priceRangePaise": [329900, 1249900] }
  },
  "inbound": null
}
```
Errors: `400 VALIDATION_FAILED`, `503 PROVIDER_UNAVAILABLE`.

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/flights/offers/:offerId` | Public | Details of a signed offer (segments, fare breakdown, baggage, rules). `409 OFFER_EXPIRED` |
| POST | `/flights/offers/:offerId/price` | Public | `{ adults, children, infants }` → re-priced offer. `409 OFFER_PRICE_CHANGED` with `details.newPrice` |

### 3.4 Hotels (M1)

**GET `/hotels/search`** — Public. Params: `destination` (city or destination slug, required), `checkIn`, `checkOut` (≥ checkIn + 1 night, ≤ 30 nights), `rooms` 1–8, `adults` 1–16, `children` 0–8, `minPricePaise`, `maxPricePaise`, `stars` (csv 1–5), `minRating` (0–5), `amenities` (csv of `WIFI, BREAKFAST, PARKING, POOL, GYM, SPA, AC`), `freeCancellation` (bool), `propertyType` (csv), `sort` (`RECOMMENDED` · `PRICE_ASC` · `PRICE_DESC` · `RATING`), `page`, `pageSize`.

Response: `{ provider, items: [{ hotelId, name, city, stars, rating, reviewCount, mainImage, amenities[], lowestNightlyPaise, totalForStayPaise, currency, freeCancellationAvailable, availableRoomTypes }], page, pageSize, total, facets }`.

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/hotels/:id?checkIn&checkOut&rooms&adults` | Public | Detail + `rooms[]` with per-stay price, availability for the dates, `cancellationPolicy { refundable, freeUntil, feePaise }`, `mealPlan` |
| GET | `/hotels/:id/reviews?page=` | Public | Paginated |
| POST | `/hotels/:id/reviews` | User | `{ rating 1–5, comment 10–2000 chars, bookingId? }` — one per user per hotel; marked verified when linked to a confirmed stay at this hotel |

### 3.5 Wishlists (M2)

| Method | Path | Auth | Request → Response | Errors |
|---|---|---|---|---|
| GET | `/wishlists` | User | → `[{ id, name, isDefault, itemCount, coverImageUrl, updatedAt }]` | |
| POST | `/wishlists` | User | `{ name (1–80) }` → `201 { wishlist }` | `409` duplicate name |
| GET | `/wishlists/:id` | User | → `{ wishlist, items: [{ id, itemType, refId, snapshot, priceAtSavePaise, currentPricePaise?, note, position }] }` | `404` if not owned |
| PATCH | `/wishlists/:id` | User | `{ name? }` | `400` renaming the default list |
| DELETE | `/wishlists/:id` | User | `204` | `400` deleting the default list |
| POST | `/wishlists/:id/items` | User | `{ itemType, refId, offerId?, dateKey?, note? }` → `201 { item }` | `409` duplicate (returns the existing item); `409 OFFER_EXPIRED` |
| PATCH | `/wishlists/:id/items/:itemId` | User | `{ note?, position?, moveToWishlistId? }` | |
| DELETE | `/wishlists/:id/items/:itemId` | User | `204` | |
| GET | `/saved/status?refs=HOTEL:<id>,DESTINATION:<id>` | User | → map of ref → wishlist ids (drives heart icons) | |
| POST | `/wishlists/merge-guest` | User | `{ items: [...] }` (guest localStorage) → `{ added, skipped }` | max 100 items |
| POST | `/wishlists/compare` | User | `{ itemIds: [2..4] }` → normalised comparison table | `400` mixed item types |
| POST | `/wishlists/:id/convert-to-trip` | User | `{ name, startDate?, endDate?, budgetPaise?, itemIds? }` → `201 { trip }` | |

### 3.6 Trips (M7)

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET / POST | `/trips` | User | Create `{ name, destinationId?, startDate?, endDate?, budgetPaise? }` |
| GET / PATCH / DELETE | `/trips/:id` | User (member to read; editor+ to modify; owner to delete) | GET includes `progress` and `budgetSummary { budgetPaise, estimatedPaise, bookedPaise, byCategory }` |
| GET / POST | `/trips/:id/members` | User (owner) | `{ email or travellerId, role }` |
| DELETE | `/trips/:id/members/:memberId` | User (owner) | |
| GET / POST | `/trips/:id/itinerary` | User (editor+) | Item `{ dayIndex, type, title, startTime?, endTime?, location?, estimatedCostPaise?, bookingId?, wishlistItemId? }` |
| PATCH / DELETE | `/trips/:id/itinerary/:itemId` | User (editor+) | |
| POST | `/trips/:id/itinerary/reorder` | User (editor+) | `{ dayIndex, itemIds[] }` |

### 3.7 Bookings (M3) — all **User**, ownership enforced

| Method | Path | Request → Response | Notes / errors |
|---|---|---|---|
| POST | `/bookings` | `{ type: 'FLIGHT', offerIds: [outbound, inbound?], pax }` or `{ type: 'HOTEL', hotelId, roomId, checkIn, checkOut, rooms, adults, children }` + `Idempotency-Key` → `201 { booking (DRAFT) }` | Server re-prices; `409 OFFER_EXPIRED / OFFER_PRICE_CHANGED / INSUFFICIENT_INVENTORY` |
| PUT | `/bookings/:id/travellers` | `{ contact: { email, phone }, travellers: [{ type, firstName, lastName, dateOfBirth, gender, nationality, passportNumber?, travellerId? }] }` → `{ booking }` | count and types must match pax; age rules per type; DRAFT only |
| POST | `/bookings/:id/checkout` | `Idempotency-Key` → `{ booking (PENDING), payment: { gateway: 'RAZORPAY', orderId, amountPaise, currency, keyId, isTestMode }, holdExpiresAt }` | Holds inventory for 15 min; `409 INVALID_STATE_TRANSITION`, `409 INSUFFICIENT_INVENTORY` |
| GET | `/bookings?status=&type=&page=` | → paginated `{ id, reference, type, status, title, dates, totalPaise, currency, createdAt }` | |
| GET | `/bookings/:id` | → full booking incl. items, travellers, payments, event timeline | `404` if not owned |
| GET | `/bookings/:id/cancellation-quote` | → `{ refundablePaise, feePaise, policyText }` | CONFIRMED only |
| POST | `/bookings/:id/cancel` | `{ reason? }` + `Idempotency-Key` → `{ booking (CANCELLED or REFUND_PENDING), refund? }` | per policy; `409` if not cancellable |

### 3.8 Payments (M4)

| Method | Path | Auth | Request → Response | Notes |
|---|---|---|---|---|
| POST | `/payments/verify` | User | `{ bookingId, razorpayOrderId, razorpayPaymentId, razorpaySignature }` + `Idempotency-Key` → `{ booking, payment }` | HMAC verification + server-side fetch of payment status and amount; `402 PAYMENT_VERIFICATION_FAILED` |
| POST | `/payments/:bookingId/retry` | User | → new order for a FAILED booking whose offer/hold is still valid | `409` otherwise |
| GET | `/payments` | User | → payment history | |
| POST | `/webhooks/razorpay` | Public (HMAC) | raw Razorpay event body; header `X-Razorpay-Signature` | `200` after a valid signature (duplicates ignored); `400` bad signature. Events: `payment.authorized`, `payment.captured`, `payment.failed`, `refund.processed`, `refund.failed` |

### 3.9 Notifications (M9)

| Method | Path | Auth |
|---|---|---|
| GET | `/notifications?unread=true&page=` | User |
| POST | `/notifications/:id/read` · `/notifications/read-all` | User |

### 3.10 Admin (M8) — all **Admin**, every mutation audit-logged

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/stats?from&to` | bookings by status, captured amount (test), payment success rate, new users |
| GET / PATCH | `/admin/users`, `/admin/users/:id` | list/search; `{ isActive?, role? }` (admins can't demote themselves) |
| GET | `/admin/bookings`, `/admin/bookings/:id` | filters: status, type, date, reference |
| POST | `/admin/bookings/:id/refund` | `{ amountPaise?, reason }` + `Idempotency-Key` → refund |
| GET | `/admin/payments`, `/admin/refunds` | |
| CRUD | `/admin/destinations`, `/admin/hotels`, `/admin/hotels/:id/rooms`, `/admin/flights`, `/admin/flights/:id/patterns`, `/admin/airports` | replaces today's unauthenticated catalogue routes |
| POST | `/admin/seed/demo` | replaces the public `GET …/seed` routes; disabled in production |
| GET | `/admin/audit-logs?entityType&entityId&actor&page` | read-only |

### 3.11 AI assistant (M10, optional, behind a feature flag)

| Method | Path | Auth | Request → Response | Limits |
|---|---|---|---|---|
| POST | `/assistant/plan` | User | `{ prompt (≤ 1000 chars), originAirport?, budgetPaise?, days?, travellers? }` → `{ suggestions: [{ destination, why, estimatedBudget: { flightsPaise, stayPaise, activitiesPaise, isEstimate: true }, liveSearchLinks }], itineraryDraft? }` | 20 requests/user/day; token cap per request; `503` when disabled |
| POST | `/assistant/plan/:draftId/save-to-trip` | User | `{ tripId? }` → `{ trip }` (items marked `source: 'AI'`, editable) | |

### 3.12 System

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/health` | Public | `{ status, db, version }` |
| GET | `/config/public` | Public | `{ razorpayKeyId, mapsEnabled, assistantEnabled, inventoryMode: 'demo' }` |

## 4. Deprecation of existing routes

| Existing | Replaced by | When |
|---|---|---|
| `/user/*` | `/me`, `/admin/users` | Locked down in M0 (`/user/me` + Admin-only routes); renamed in M8 |
| `/airports/*` CRUD, `/flight/create`, `/flight/schedule`, `/flight/recurring-pattern`, `/hotel` CRUD, all `/…/seed` | `/admin/*` | Behind the Admin guard since M0; moved to `/admin/*` in M8 |
| `POST /flight/filterFlight` | `GET /flights/search` | M1 |
| `/hotel/search`, `/hotel/:id` | `/hotels/search`, `/hotels/:id` | M1 |
| `/hotel/favourite*` | `/wishlists/*` | M2 |
| `/hotel/booking*` | `/bookings/*` | M3 |
