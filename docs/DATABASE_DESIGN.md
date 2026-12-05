# WingSprint — Database Design

> Status: **M0 schema changes implemented** (§8.1); everything else is still a proposal · PostgreSQL 16+ · TypeORM 0.3 · updated 2026-12-05
> The current schema and its problems are documented in [PROJECT_AUDIT.md](PROJECT_AUDIT.md) §6.

## 1. Conventions

| Topic | Convention | Reason |
|---|---|---|
| Table names | `snake_case`, plural | Matches the existing tables |
| Column names | TypeORM default (camelCase, quoted in SQL) | Matches the existing columns; switching naming strategy would rename every column (destructive) |
| Primary keys | `uuid` (`gen_random_uuid()`) for new tables; **`users.id` stays `integer`** | Changing the `users` PK type is destructive; FKs to users are `integer` |
| Money | `bigint` amount in **minor units** (`...Paise`) + `currency char(3)` | Exact arithmetic; matches Razorpay. Existing `decimal` price columns are kept and phased out (expand/contract) |
| Time | `timestamptz` for instants; `date` for stay dates; airport-local times derived from `airports.timezone` | Removes server-timezone bugs |
| Enums | PostgreSQL `enum` types for closed sets (status, role, cabin) | DB-level integrity |
| Lists | `jsonb` (or child tables) instead of `simple-array` for new columns | `simple-array` breaks on commas |
| Soft delete | `isActive` / `deletedAt` on catalogue and user-owned data; financial rows are never deleted | Auditability |
| Audit columns | `createdAt`, `updatedAt` (`timestamptz`) on every table | — |

## 2. Entity evaluation

| Brief entity | Decision | Table(s) |
|---|---|---|
| Users | **Keep + extend** (role, unique email/username, isActive, homeAirportCode, emailVerifiedAt) | `users` |
| UserProfiles | **Not created** — profile fields fit in `users`; a 1:1 table adds joins for no benefit | — |
| (Saved travellers) | **New** — needed for checkout and trips | `travellers` |
| Destinations | **New** | `destinations` |
| Airports | **Keep** (remove the duplicate entity class); add `destinationId` FK and a `city` index | `airports` |
| Flights | **Keep** the template/pattern/schedule/class model; add fare and baggage fields, a `cabin` enum, paise pricing, FKs to airports | `flights`, `flight_class_templates`, `flight_recurring_patterns`, `flight_schedules`, `flight_schedule_classes` |
| FlightSearches / HotelSearches | **Postponed (P2)** — no MVP feature needs them; structured logs cover analytics. Add `search_events` if recently-viewed or analytics need it | — |
| Hotels / Rooms | **Keep + extend** (propertyType, check-in/out times, room cancellation policy, paise pricing) | `hotels`, `hotel_rooms`, `hotel_amenities` |
| (Room availability by date) | **New** — required for correct date-based availability and holds | `hotel_room_inventory` |
| Wishlists / WishlistItems | **New**, replacing `favourites` (data migrated) | `wishlists`, `wishlist_items` |
| Trips / TripMembers / ItineraryItems | **New** | `trips`, `trip_members`, `itinerary_items` |
| Bookings / BookingPassengers | **New unified aggregate**; legacy `hotel_bookings` frozen read-only | `bookings`, `booking_items`, `booking_travellers`, `booking_events`, `inventory_holds` |
| Payments / Refunds | **New** | `payments`, `payment_events`, `refunds` |
| PriceAlerts | **New (P2)** | `price_alerts` |
| Notifications | **New** (+ outbox) | `notifications`, `outbox_events` |
| Reviews | **Keep** `hotel_reviews`; fix the `userId` type; add `bookingId` for verified stays | `hotel_reviews` |
| (Platform) | **New** | `refresh_tokens`, `idempotency_keys`, `audit_logs`, `ai_usage` (P2) |

## 3. Entity-relationship overview

```mermaid
erDiagram
  users ||--o{ travellers : saves
  users ||--o{ wishlists : owns
  wishlists ||--o{ wishlist_items : contains
  users ||--o{ trips : owns
  trips ||--o{ trip_members : has
  users ||--o{ trip_members : "is member"
  trips ||--o{ itinerary_items : schedules
  users ||--o{ bookings : makes
  trips |o--o{ bookings : groups
  bookings ||--|{ booking_items : contains
  bookings ||--|{ booking_travellers : lists
  bookings ||--o{ booking_events : history
  booking_items ||--o| inventory_holds : holds
  bookings ||--o{ payments : "paid by"
  payments ||--o{ payment_events : receives
  payments ||--o{ refunds : "refunded by"
  users ||--o{ notifications : receives
  users ||--o{ refresh_tokens : has
  users ||--o{ price_alerts : sets

  destinations ||--o{ airports : "served by"
  destinations ||--o{ hotels : contains
  airports ||--o{ flights : "origin/destination"
  flights ||--o{ flight_class_templates : "fare classes"
  flights ||--o{ flight_recurring_patterns : operates
  flights ||--o{ flight_schedules : "dated instances"
  flight_schedules ||--o{ flight_schedule_classes : "seats and price"
  hotels ||--o{ hotel_rooms : offers
  hotel_rooms ||--o{ hotel_room_inventory : "per night"
  hotels ||--o{ hotel_amenities : has
  hotels ||--o{ hotel_reviews : receives
```

Cardinality notes
- A **wishlist item** references exactly one target by `(itemType, refId)`: a hotel, a destination, or a *flight offer snapshot*. Offers are ephemeral, so the item stores a JSON snapshot plus the schedule-class id.
- A **booking** has 1..n items (a round trip = 2 flight items; a hotel stay = 1 item with n rooms) and 1..n travellers.
- A **booking** belongs to 0..1 trip; a trip can have many bookings.
- A **payment** belongs to exactly one booking; a booking can have several payment attempts, but only one `CAPTURED`.

## 4. Table definitions (new and changed)

Only the important columns are listed. Every table also has `createdAt` and `updatedAt` (`timestamptz`).

### 4.1 Identity
**users** (changed)
| Column | Type | Notes |
|---|---|---|
| id | `integer` PK | unchanged |
| email | `varchar(254)` | **UNIQUE (lower(email))** — new |
| username | `varchar(30)` | **UNIQUE** — new; widened from 15 |
| password | `varchar` | bcrypt; never selected by default (`select: false`) |
| role | `enum('USER','ADMIN')` default `USER` | new |
| isActive | `boolean` default true | new |
| homeAirportCode | `char(3)` null | new |
| emailVerifiedAt | `timestamptz` null | new |
| mobile, age, gender, name, profile | existing | `mobile` widened to `varchar(15)` for E.164 |

**travellers**: `id uuid`, `userId int FK→users ON DELETE CASCADE`, `firstName`, `lastName`, `dateOfBirth date`, `gender`, `nationality char(2)`, `passportNumber varchar(20) null`, `passportExpiry date null`, `isPrimary bool`.

**refresh_tokens**: `id uuid`, `userId int FK`, `tokenHash char(64) UNIQUE`, `familyId uuid`, `expiresAt`, `revokedAt null`, `replacedById uuid null`, `userAgent`, `ip`.

### 4.2 Catalogue
**destinations**: `id uuid`, `slug varchar UNIQUE`, `name`, `country`, `countryCode char(2)`, `state null`, `summary text`, `description text`, `heroImageUrl`, `gallery jsonb`, `bestMonths smallint[]`, `typicalBudgetPerDayPaise bigint`, `tags text[]`, `isFeatured bool`, `trendingScore int`, `latitude/longitude numeric(9,6)`, `isActive`.

**airports** (changed): remove the duplicate entity class; add `destinationId uuid FK null`; index `lower(city)`; seeds use ISO-2 `countryCode`.

**flights** (changed): FKs `originAirport → airports.code` and `destinationAirport → airports.code` (after data cleanup); `durationMinutes int`; `stops smallint default 0`; `airlineCode char(2)`. `airlineLogo` becomes nullable (currently `NOT NULL` with no default).

**flight_class_templates** (changed): `cabin enum('ECONOMY','PREMIUM_ECONOMY','BUSINESS','FIRST')` (replacing free-text `className`), `basePricePaise bigint`, `currency char(3) default 'INR'`, `checkedBaggageKg smallint`, `cabinBaggageKg smallint`, `refundable bool`, `changeFeePaise bigint null`, `cancellationFeePaise bigint null`.

**flight_recurring_patterns** (changed): `effectiveUntil` → nullable (fixes the current insert bug); `daysOfWeek` → `smallint[]` (ISO 1–7) via expand/contract.

**flight_schedules** (changed): `departureTime/arrivalTime` → `timestamptz`; `recurringPatternId` → a real FK; **UNIQUE (flightId, departureTime)**.

**flight_schedule_classes** (changed): `cabin`, `currentPricePaise`, `availableSeats CHECK (availableSeats BETWEEN 0 AND capacity)`; **UNIQUE (scheduleId, cabin)**.

**hotels** (changed): `destinationId uuid FK null`, `propertyType enum('HOTEL','RESORT','HOMESTAY','APARTMENT')`, `checkInTime time`, `checkOutTime time`, `images jsonb` (expand/contract from `simple-array`).

**hotel_rooms** (changed): `basePricePaise bigint`, `currency`, `refundable bool`, `freeCancellationHours int null` (free cancellation until N hours before check-in), `cancellationFeePaise bigint null`, `mealPlan enum('ROOM_ONLY','BREAKFAST','HALF_BOARD','FULL_BOARD')`. `availableRooms` is superseded by `hotel_room_inventory`.

**hotel_room_inventory** (new): `roomId uuid FK`, `date date`, `total smallint`, `available smallint CHECK (available BETWEEN 0 AND total)`, `pricePaise bigint null` (per-night override). **PK (roomId, date)**. Rows are generated for a rolling 365-day window by a seed/job.

**hotel_reviews** (changed): `userId` → `integer FK→users null` (expand/contract: add `authorUserId`, drop the old uuid column later with approval), `bookingId uuid FK null`, `rating CHECK (rating BETWEEN 1 AND 5)`.

### 4.3 Wishlists
**wishlists**: `id uuid`, `userId int FK CASCADE`, `name varchar(80)`, `isDefault bool`, `coverImageUrl null`, `shareToken varchar null UNIQUE` (P2). **Partial UNIQUE (userId) WHERE isDefault**.

**wishlist_items**: `id uuid`, `wishlistId uuid FK CASCADE`, `itemType enum('FLIGHT_OFFER','HOTEL','DESTINATION')`, `refId varchar(64)` (hotel id / destination id / schedule-class id), `dateKey varchar(32) default ''` (e.g. stay or travel dates, so the same hotel can be saved for two different trips), `snapshot jsonb` (title, image, price when saved, dates, provider), `priceAtSavePaise bigint null`, `note text null`, `position int`. **UNIQUE (wishlistId, itemType, refId, dateKey)**.

### 4.4 Trips
**trips**: `id uuid`, `ownerId int FK`, `name`, `destinationId uuid FK null`, `startDate date null`, `endDate date null CHECK (endDate >= startDate)`, `budgetPaise bigint null`, `currency`, `coverImageUrl`, `status enum('PLANNING','BOOKED','COMPLETED','ARCHIVED')`, `sourceWishlistId uuid null`.

**trip_members**: `id uuid`, `tripId FK CASCADE`, `userId int FK null`, `travellerId uuid FK null`, `invitedEmail null`, `role enum('OWNER','EDITOR','VIEWER')`, `status enum('INVITED','ACTIVE')`. UNIQUE `(tripId, userId)`.

**itinerary_items**: `id uuid`, `tripId FK CASCADE`, `dayIndex smallint`, `startTime time null`, `endTime time null`, `type enum('FLIGHT','STAY','ACTIVITY','TRANSPORT','FOOD','NOTE')`, `title`, `description`, `location jsonb null`, `estimatedCostPaise bigint null`, `bookingId uuid FK null`, `wishlistItemId uuid FK null`, `source enum('USER','AI')`, `position int`.

### 4.5 Bookings
**bookings**: `id uuid`, `reference char(8) UNIQUE` (human-readable, e.g. `WS7K2QPA`), `userId int FK`, `tripId uuid FK null`, `type enum('FLIGHT','HOTEL')`, `status enum('DRAFT','PENDING','CONFIRMED','FAILED','CANCELLED','REFUND_PENDING','REFUNDED')`, `provider varchar(20)`, `isDemo bool`, `subtotalPaise`, `taxesPaise`, `feesPaise`, `discountPaise`, `totalAmountPaise`, `currency`, `contactEmail`, `contactPhone`, `pricedAt`, `holdExpiresAt null`, `confirmedAt null`, `cancelledAt null`, `cancellationReason null`, `version int` (optimistic locking).

**booking_items**: `id uuid`, `bookingId FK CASCADE`, `kind enum('FLIGHT_SEGMENT','HOTEL_STAY')`, `scheduleClassId uuid FK null`, `roomId uuid FK null`, `checkIn date null`, `checkOut date null`, `quantity smallint` (seats or rooms), `unitPricePaise`, `snapshot jsonb` (flight times, hotel name, policy text at booking time), `providerRef varchar null`.

**booking_travellers**: `id uuid`, `bookingId FK CASCADE`, `travellerId uuid FK null`, `type enum('ADULT','CHILD','INFANT')`, `firstName`, `lastName`, `dateOfBirth`, `gender`, `nationality`, `passportNumber null`. Values are copied, not referenced, so later edits to saved travellers don't change booking history.

**booking_events**: `id uuid`, `bookingId FK`, `fromStatus`, `toStatus`, `event varchar(40)`, `actor enum('USER','SYSTEM','ADMIN','GATEWAY')`, `actorId null`, `metadata jsonb`, `createdAt`.

**inventory_holds**: `id uuid`, `bookingItemId uuid FK UNIQUE`, `resourceType enum('SEAT','ROOM_NIGHT')`, `resourceKey jsonb`, `quantity`, `expiresAt`, `consumedAt null`, `releasedAt null`. Partial index on `(expiresAt) WHERE consumedAt IS NULL AND releasedAt IS NULL`.

### 4.6 Payments
**payments**: `id uuid`, `bookingId FK`, `gateway enum('RAZORPAY')`, `gatewayOrderId varchar UNIQUE`, `gatewayPaymentId varchar UNIQUE null`, `amountPaise`, `currency`, `status enum('CREATED','AUTHORIZED','CAPTURED','FAILED')`, `method varchar null`, `failureCode null`, `failureReason null`, `isTestMode bool`, `verifiedAt null`. **Partial UNIQUE (bookingId) WHERE status = 'CAPTURED'**.

**payment_events**: `id uuid`, `paymentId FK null`, `gatewayEventId varchar UNIQUE`, `type varchar`, `payload jsonb` (sensitive fields removed), `signatureValid bool`, `processedAt null`.

**refunds**: `id uuid`, `paymentId FK`, `bookingId FK`, `gatewayRefundId varchar UNIQUE null`, `amountPaise CHECK (> 0)`, `status enum('REQUESTED','PROCESSING','PROCESSED','FAILED')`, `reason`, `initiatedBy enum('USER','ADMIN','SYSTEM')`.

### 4.7 Engagement and platform
**notifications**: `id uuid`, `userId FK`, `type`, `title`, `body`, `link`, `readAt null`. Index `(userId, readAt, createdAt DESC)`.

**outbox_events**: `id bigserial`, `aggregateType`, `aggregateId`, `type`, `payload jsonb`, `availableAt`, `attempts int`, `dispatchedAt null`, `lastError null`. Index `(dispatchedAt, availableAt)`.

**price_alerts** (P2): `id uuid`, `userId FK`, `wishlistItemId FK null`, `criteria jsonb`, `targetPricePaise`, `lastCheckedAt`, `lastPricePaise`, `isActive`.

**idempotency_keys**: `userId int`, `key varchar(64)`, `requestHash char(64)`, `responseStatus int`, `responseBody jsonb`, `lockedUntil null`, `expiresAt`. **PK (userId, key)**.

**audit_logs**: `id bigserial`, `actorUserId int null`, `actorRole`, `action varchar(60)`, `entityType`, `entityId`, `before jsonb null`, `after jsonb null`, `ip`, `requestId`, `createdAt`. Append-only (the production app role has no UPDATE/DELETE grant).

**ai_usage** (P2): `userId`, `date`, `requests int`, `inputTokens int`, `outputTokens int`. PK `(userId, date)`.

## 5. Important indexes

| Table | Index | Serves |
|---|---|---|
| users | UNIQUE `lower(email)`; UNIQUE `username` | login, signup |
| airports | UNIQUE `code`; btree `lower(city)`; optional `pg_trgm` GIN on `name`/`city` | autocomplete |
| flights | `(originAirport, destinationAirport) WHERE isActive` | route search |
| flight_schedules | UNIQUE `(flightId, departureTime)`; `(departureTime)` | dated search |
| flight_schedule_classes | UNIQUE `(scheduleId, cabin)` | offer lookup, locking |
| hotels | `lower(city)`; `(destinationId)`; `(rating DESC)` | hotel search/sort |
| hotel_room_inventory | PK `(roomId, date)` | availability over a date range |
| wishlist_items | `(wishlistId, position)`; UNIQUE as above | list, de-duplication |
| itinerary_items | `(tripId, dayIndex, position)` | itinerary view |
| bookings | UNIQUE `reference`; `(userId, createdAt DESC)`; `(status, holdExpiresAt)` | history, jobs |
| payments | UNIQUE `gatewayOrderId`, `gatewayPaymentId` | verification, webhooks |
| payment_events | UNIQUE `gatewayEventId` | webhook de-duplication |
| inventory_holds | partial index on active holds by `expiresAt` | expiry job |
| audit_logs | `(entityType, entityId, createdAt)`; `(actorUserId, createdAt)` | admin views |

## 6. Constraints

- FKs everywhere a relation exists. `ON DELETE CASCADE` only for owned children (wishlist items, itinerary items, booking items/travellers); `RESTRICT` for financial links (payments → bookings).
- `CHECK`s: non-negative inventory, `endDate >= startDate`, `checkOut > checkIn`, positive amounts, rating 1–5.
- Status columns are enums; the allowed **transitions** are enforced in application code (the state machine) and recorded in `booking_events`.
- At most one `CAPTURED` payment per booking (partial unique index).
- At most one default wishlist per user (partial unique index).

## 7. Transaction requirements

| Use case | Isolation / locking | Steps in one transaction |
|---|---|---|
| Checkout (`DRAFT → PENDING`) | READ COMMITTED + `SELECT … FOR UPDATE` on `flight_schedule_classes` / `hotel_room_inventory` rows **in a fixed key order** (avoids deadlocks) | re-price; check availability; decrement; insert `inventory_holds`; update booking (status, totals, `holdExpiresAt`); insert `payments(CREATED)`; insert `booking_events`; store the idempotency record |
| Payment verified (`PENDING → CONFIRMED`) | `SELECT … FOR UPDATE` on the booking row | update payment; mark holds consumed; update booking; booking_events; outbox event; audit log |
| Hold expiry | `FOR UPDATE SKIP LOCKED` on expired holds (batches of 100) | re-increment inventory; mark released; booking → FAILED; events |
| Cancellation / refund request | lock the booking | compute the refund from the policy snapshot; booking → REFUND_PENDING/CANCELLED; insert refunds(REQUESTED); release future inventory; outbox |
| Webhook processing | insert `payment_events` first (unique event id = de-duplication) | then apply the same use case as verification |
| Wishlist → trip conversion | default | create the trip + itinerary items + optional member rows |

## 8. Migration strategy

1. **Freeze the current schema**: turn `synchronize` off; generate migration `0001_baseline` from the *current* entities and **compare it with a dump of the existing local database** (`pg_dump --schema-only`). Existing databases are marked as already migrated (the baseline is recorded in the `migrations` table) rather than re-running it.
2. **Additive first (expand)**: new tables, new nullable columns, new indexes (`CREATE INDEX CONCURRENTLY` where tables may be large). No drops or renames.
3. **Backfill** in separate, idempotent migrations or scripts:
   - `favourites` → a default wishlist per user + `wishlist_items` (only rows whose `userId` maps to an existing user; others are reported, not deleted).
   - `basePrice` (decimal) → `basePricePaise`; `simple-array` → `jsonb` / `smallint[]`.
   - Generate `hotel_room_inventory` for the next 365 days from `hotel_rooms.totalRooms`.
   - Demo inventory v2 (Indian domestic + short-haul routes, INR prices) as new rows; old demo rows get `isActive = false` and are **not deleted**.
4. **Switch the code** to the new columns/tables.
5. **Contract (separate approval required)**: drop deprecated columns (decimal `basePrice`, `availableRooms`, old uuid `userId` columns), the `favourites` table and the legacy `hotel_bookings` table — only after a backup and an explicit go-ahead.
6. Every migration has a tested `down()`. Integration tests run all migrations from scratch on a disposable Postgres.
7. **Seeds** are separate from migrations (`npm run seed:demo`, `npm run seed:admin`) and idempotent (upsert by natural key).

Legacy `hotel_bookings` rows were created without any payment, so they are **not** migrated into `bookings` as confirmed bookings. The table becomes read-only and appears as legacy data in the admin area until it's removed.

### 8.1 Implemented in M0

Migrations live in `wingsprint-backend/src/database/migrations`; `synchronize` is off (`DB_SYNCHRONIZE=false`, and refused in production).

| Migration | What it does |
|---|---|
| `1796482412143-Baseline` | The pre-M0 schema, generated from the entities before any change. **Skips itself if `users` already exists**, so existing databases (created by `synchronize`) are adopted without re-creating anything. Cannot be reverted. |
| `1796482489114-M0Foundation` | Hand-written, non-destructive, reversible. `users`: adds `role` (enum `USER`/`ADMIN`, default `USER`), `isActive`, `createdAt`, `updatedAt`; `mobile` → `varchar(15)` via `ALTER TYPE` (data kept); unique index on `lower(email)` (aborts if duplicates exist). `hotel_reviews`, `hotel_bookings`, `favourites`: `userId` uuid → integer **only if every value is NULL** (aborts otherwise), then FK to `users` (`SET NULL` / `RESTRICT` / `CASCADE`) and an index. `flights.airlineLogo` and `flight_recurring_patterns.effectiveUntil` become nullable. |

Notes:
- No unique index on `username`: the existing local `wingsprint` database already holds a duplicate username, so uniqueness is enforced case-insensitively in the API instead. A data clean-up plus the index is a later, approval-gated change.
- Because the `userId` columns were converted in place, the "old uuid `userId` columns" in step 5 no longer need a contract step.
- Verified: `npm run migration:generate` against a migrated database reports **no changes** (entities and migrations agree); both migrations were rehearsed on a copy of the existing `wingsprint` database; e2e tests run all migrations from an empty schema on every run.
- Databases: `wingsprint_dev` (development, migrated), `wingsprint_test` (e2e, wiped each run). The original `wingsprint` database has **not** been migrated — the owner runs `DB_NAME=wingsprint npm run migration:run` when ready.

