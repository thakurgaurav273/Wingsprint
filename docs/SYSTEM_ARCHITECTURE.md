# WingSprint — System Architecture

> Status: **Proposed (target) architecture, awaiting approval** · 2026-12-05
> Current state is in [PROJECT_AUDIT.md](PROJECT_AUDIT.md) §4. This document describes where we're going and **keeps the existing stack**: Angular 19, NestJS 11, PostgreSQL, TypeORM.

## 0. Guiding decisions

| # | Decision | Why |
|---|---|---|
| D1 | **Keep Angular 19 + NestJS 11 + PostgreSQL + TypeORM** | All are current and fit the problem, and the project already uses them. Nothing justifies a rewrite. |
| D2 | **Modular monolith** API (one deployable, clear module boundaries) | Right size for one team and a portfolio; modules can be extracted later. |
| D3 | **Provider adapters** for flight and hotel inventory, starting with a `DemoInventoryProvider` built on the existing catalogue tables | Amadeus Self-Service shut down in July 2026; TBO/TripJack need contracts. Keeps the UI honest and lets a real provider be added later. |
| D4 | **Unified `bookings` aggregate** for flight and hotel bookings, with an explicit state machine | One lifecycle, one payment flow, one history screen. |
| D5 | **Postgres is the only stateful dependency** at first (holds, job scheduling, outbox, rate-limit store) | Fewer moving parts to deploy for a demo; Redis can come later. |
| D6 | **Migrations replace `synchronize`** | Safe, reviewable schema changes. |
| D7 | **Money as integer minor units (paise) + ISO currency** | Avoids float and decimal-as-string bugs; matches Razorpay's API. |
| D8 | **The server is the source of truth for price, availability and payment status** | The client never decides that a booking is confirmed. |
| D9 | **Minimal new dependencies**, each justified (see §15) | Explicit constraint in the brief. |

## 1. High-level architecture

```mermaid
flowchart TB
  subgraph Client["Browser"]
    SPA["Angular 19 SPA<br/>feature routes · signal stores · design system"]
  end

  subgraph API["NestJS 11 modular monolith"]
    direction TB
    GW["HTTP layer<br/>Helmet · CORS allow-list · Throttler · ValidationPipe · exception filter · request-id"]
    subgraph Domain["Domain modules"]
      AUTH[auth / users]
      CAT[catalog<br/>airports · destinations]
      FLT[flights]
      HTL[hotels]
      WSH[wishlists]
      TRP[trips]
      BKG[bookings]
      PAY[payments]
      NTF[notifications]
      ADM[admin + audit]
      AI[ai-assistant]
    end
    subgraph Ports["Provider ports"]
      FP[FlightInventoryProvider]
      HP[HotelInventoryProvider]
      PGW[PaymentGateway]
      MAIL[EmailSender]
      LLM[LlmClient]
    end
    JOBS["Scheduler<br/>hold expiry · payment reconciliation · outbox dispatch"]
  end

  DB[(PostgreSQL)]
  RZP[Razorpay<br/>test mode]
  DEMO[Demo inventory<br/>catalogue tables]
  EXT_F[Future: licensed flight API]
  EXT_H[Future: hotel supplier API]
  SMTP[Email provider<br/>console in dev]
  LLMP[LLM provider<br/>optional]
  MAPS[Maps embed<br/>restricted key]

  SPA -- "HTTPS JSON /api/v1" --> GW --> Domain
  Domain --> Ports
  FLT --> FP --> DEMO
  FP -.-> EXT_F
  HTL --> HP --> DEMO
  HP -.-> EXT_H
  PAY --> PGW --> RZP
  RZP -- "webhooks" --> GW
  NTF --> MAIL --> SMTP
  AI --> LLM --> LLMP
  Domain --> DB
  JOBS --> DB
  SPA -. "Razorpay Checkout.js" .-> RZP
  SPA -. iframe .-> MAPS
```

## 2. Repository layout (proposed)

```
WingSprint/                       ← single git repository (needs approval)
├── booking-app/                  Angular SPA (folder name kept to avoid churn)
├── wingsprint-backend/           NestJS API (folder name kept)
├── docs/                         audit, PRD, architecture, DB, API, roadmap, status
├── docker-compose.yml            local Postgres (+ a test DB)
├── .github/workflows/ci.yml      typecheck · lint · test · build for both apps
└── README.md
```

## 3. Frontend architecture

```
booking-app/src/
├── environments/                 apiBaseUrl, razorpayKeyId (public), feature flags
├── app/
│   ├── core/                     HTTP interceptors (auth, error, request-id), guards (auth, admin),
│   │                             AuthStore (signals), token refresh, global error toasts
│   ├── shared/
│   │   ├── ui/                   design system: button, input, select, date-range, stepper,
│   │   │                         card, chip, badge, rating, price, modal, toast, skeleton,
│   │   │                         empty-state, tabs, pagination, provider-badge ("Demo inventory")
│   │   ├── pipes/                inr-currency, duration, local-time
│   │   ├── models/               API types (one definition per entity)
│   │   └── utils/                dates, money (paise ↔ ₹), query-param codecs
│   ├── features/                 lazy-loaded route groups
│   │   ├── home/  discover/
│   │   ├── flights/              search, results, details
│   │   ├── stays/                search, results, details
│   │   ├── wishlists/            list, detail, compare
│   │   ├── trips/                list, detail (overview · itinerary · budget · travellers)
│   │   ├── checkout/             review → travellers → payment → status
│   │   ├── account/              profile, travellers, bookings, security, preferences
│   │   ├── auth/                 login, signup, forgot/reset
│   │   ├── assistant/            AI chat (behind a flag)
│   │   └── admin/                dashboard, users, bookings, payments, refunds, catalogue, audit
│   └── app.routes.ts
└── styles/                       tokens.scss (colour, type, spacing, radius, shadow), base, utilities
```

Principles
- **Standalone components + signals**; one store per feature (a plain injectable with signals). No NgRx: the app doesn't need it.
- **The URL is the state for search** (`/flights?from=BLR&to=GOI&depart=2027-01-10&adults=2&cabin=ECONOMY`), so refresh and sharing work.
- **A typed API client per feature**; DTO types mirror the API spec.
- **Public routes** for home/discover/search/details; `authGuard` only on save/plan/book/account; `adminGuard` on `/admin`.
- **Every async view has loading (skeleton), empty and error states.**
- **Accessibility**: real `<button>`/`<a>` elements; Angular CDK `a11y` (focus trap, live announcer) for modals and date pickers.
- **Design tokens** replace per-component magic numbers, which also brings component stylesheets back under the production budget.
- Existing screens are **migrated into the feature folders one at a time** as each milestone touches them; there's no big-bang move.

## 4. Backend architecture

```
wingsprint-backend/src/
├── main.ts                       Helmet, CORS allow-list, global ValidationPipe(whitelist, forbidNonWhitelisted, transform),
│                                 exception filter, /api/v1 prefix, raw body for webhooks
├── config/                       typed config + env validation (fails fast on missing secrets)
├── database/                     data-source.ts (CLI), migrations/, seeds/ (demo inventory, admin user)
├── common/                       guards (JwtAuthGuard, RolesGuard), decorators (@CurrentUser, @Roles, @Public),
│                                 interceptors (request-id, serialisation), filters, pagination, money utils,
│                                 idempotency service
├── auth/  users/                 register, login, refresh, logout, profile, saved travellers
├── catalog/                      airports (fixed search), destinations
├── flights/                      search service → FlightInventoryProvider; offer pricing; seat holds
│   └── providers/demo/           DemoFlightProvider (existing Flight/Pattern/Schedule tables)
├── hotels/                       search service → HotelInventoryProvider; room holds
│   └── providers/demo/           DemoHotelProvider (existing Hotel/Room tables)
├── wishlists/                    wishlists, items, compare
├── trips/                        trips, members, itinerary items, budget summary
├── bookings/                     booking aggregate, state machine, holds, cancellation policy
├── payments/                     PaymentGateway port, RazorpayGateway, webhook controller, refunds
├── notifications/                outbox, in-app notifications, EmailSender port
├── admin/                        stats, management endpoints (RolesGuard ADMIN)
├── audit/                        audit_logs writer (interceptor + explicit calls)
├── ai/                           LlmClient port, assistant service, usage limits
└── jobs/                         @nestjs/schedule crons
```

Layering inside a module: **controller** (HTTP, DTO validation, auth) → **service** (use cases, transactions) → **repository** (TypeORM) and **ports** (external systems). Controllers never touch repositories directly. The existing `flight`, `hotel`, `airports`, `user` and `auth` modules are evolved in place (renamed/split only where needed), not rewritten.

### 4.1 Provider adapter contracts

```ts
interface FlightInventoryProvider {
  readonly id: string;              // 'demo' | 'amadeus' | ...
  readonly isLive: boolean;         // false for demo → UI shows "Demo inventory"
  search(q: FlightSearchQuery): Promise<FlightOffer[]>;
  price(offerId: string, pax: PaxCounts): Promise<PricedOffer>;   // re-price before booking
  hold(offer: PricedOffer, pax: PaxCounts, ttlSec: number): Promise<InventoryHold>;
  release(holdId: string): Promise<void>;
  confirm(holdId: string, bookingRef: string): Promise<ProviderConfirmation>;
}
// HotelInventoryProvider mirrors this with stay dates, rooms and guests.
```

`FlightOffer.id` is an opaque, **signed** token (provider + schedule/class + date + price snapshot + expiry), so the client can't tamper with it and the server can re-validate it.

## 5. Database architecture

PostgreSQL 16 via TypeORM with explicit migrations. See [DATABASE_DESIGN.md](DATABASE_DESIGN.md) for entities, indexes and the migration plan. Main points:
- Inventory tables stay (flights, schedules, classes, hotels, rooms) and gain date-level availability (`hotel_room_inventory`).
- New aggregates: `wishlists`, `trips`, `bookings` (+ passengers, items), `payments`, `refunds`, `notifications`, `audit_logs`, `idempotency_keys`, `refresh_tokens`.
- Row locking (`SELECT … FOR UPDATE`) for seat/room decrements inside the booking transaction.

## 6. Authentication and authorisation

- **Access token**: JWT (HS256, secret from env), 15 min, held **in memory** in the SPA and sent as `Authorization: Bearer`.
- **Refresh token**: random 256-bit value stored **hashed** in `refresh_tokens`, delivered as an `HttpOnly; Secure; SameSite` cookie scoped to `/api/v1/auth`; rotated on every use; reuse of a rotated token revokes the whole token family.
- **Roles**: `users.role` ∈ {`USER`, `ADMIN`}; `RolesGuard` + `@Roles('ADMIN')`. Ownership checks in services (users only see their own wishlists, trips, bookings and payments).
- **Rate limits**: login/register/refresh 5/min/IP; AI endpoints per user per day.
- Passwords: bcrypt (cost 12). Entities never serialise `password` (`@Exclude` + `ClassSerializerInterceptor`, plus explicit response DTOs).

```mermaid
sequenceDiagram
  autonumber
  participant U as SPA
  participant A as API /auth
  participant DB as Postgres
  U->>A: POST /auth/login {email, password}
  A->>DB: find user, bcrypt.compare
  A->>DB: insert refresh_tokens(hash, family, expires)
  A-->>U: 200 {accessToken, user} + Set-Cookie rt (HttpOnly)
  Note over U: access token kept in memory only
  U->>A: GET /bookings (Bearer access)
  A-->>U: 200
  U->>A: GET /bookings (access expired)
  A-->>U: 401
  U->>A: POST /auth/refresh (cookie rt)
  A->>DB: verify hash, rotate (revoke old, insert new)
  A-->>U: 200 {accessToken} + Set-Cookie rt'
  U->>A: retry GET /bookings
```

Deployment note: if the SPA and API are on different sites, the refresh cookie needs `SameSite=None; Secure` plus CORS `credentials: true`. The recommended setup is one domain, with the SPA calling `/api` through a reverse proxy, which avoids third-party-cookie problems.

## 7. Booking lifecycle

```mermaid
stateDiagram-v2
  [*] --> DRAFT: POST /bookings (offer priced, travellers pending)
  DRAFT --> PENDING: POST /bookings/:id/checkout (inventory held, payment order created)
  DRAFT --> CANCELLED: user abandons / draft TTL
  PENDING --> CONFIRMED: payment verified (signature, webhook or reconciliation)
  PENDING --> FAILED: payment failed / hold expired / provider confirm failed
  FAILED --> PENDING: retry payment while the offer is still valid
  CONFIRMED --> REFUND_PENDING: cancellation accepted (policy allows refund)
  CONFIRMED --> CANCELLED: cancellation, non-refundable
  REFUND_PENDING --> REFUNDED: refund.processed
  REFUND_PENDING --> CONFIRMED: refund failed, manual review (admin)
  CANCELLED --> [*]
  REFUNDED --> [*]
```

Rules
- Transitions happen only inside `BookingStateMachine.transition(booking, event)`, which checks the move is allowed and writes a `booking_events` row (history) and an `audit_logs` row, all in the same DB transaction.
- `DRAFT → PENDING` runs in one transaction: re-price, `SELECT … FOR UPDATE` the inventory rows, decrement availability, insert the hold with `expires_at = now() + 15 min`, and create the `payments` row. The Razorpay order is created after commit; if that call fails, the booking is marked `FAILED` and the hold released.
- **Holds** are released by the expiry job (every minute) or on failure. Release re-increments inventory exactly once (guarded by `released_at IS NULL`).
- **Price is frozen** at `PENDING` (`bookings.total_amount_paise`) and never taken from the client.
- **Idempotency**: `POST /bookings`, `/checkout`, `/payments/verify` and `/cancel` accept an `Idempotency-Key` header; responses are stored in `idempotency_keys` (user, key, request hash, response, 24 h TTL).

## 8. Payment lifecycle (Razorpay, test mode)

```mermaid
sequenceDiagram
  autonumber
  participant U as SPA
  participant API as API
  participant DB as Postgres
  participant R as Razorpay
  U->>API: POST /bookings/:id/checkout (Idempotency-Key)
  API->>DB: TX re-price, lock + decrement inventory, hold 15m, booking=PENDING, payment=CREATED
  API->>R: orders.create {amount in paise, INR, receipt=bookingRef, notes.bookingId}
  R-->>API: order_id
  API->>DB: payment.gateway_order_id = order_id
  API-->>U: {razorpayOrderId, amount, keyId, booking}
  U->>R: Checkout.js (test card / test UPI)
  R-->>U: {razorpay_payment_id, razorpay_order_id, razorpay_signature}
  U->>API: POST /payments/verify (Idempotency-Key)
  API->>API: HMAC_SHA256(order_id|payment_id, key_secret) equals signature?
  API->>R: payments.fetch(payment_id): captured/authorized, amount matches
  API->>DB: TX payment=CAPTURED, booking=CONFIRMED, hold consumed, outbox BookingConfirmed
  API-->>U: {booking: CONFIRMED}
  R-)API: webhook payment.captured (X-Razorpay-Signature)
  API->>API: verify HMAC(raw body, webhook_secret), dedupe by event id
  API->>DB: no-op if already CONFIRMED (idempotent)
```

Failure and edge cases
- **The client never reaches `/verify`** (closed tab): the webhook confirms the booking; if the webhook is also lost, the reconciliation job polls Razorpay for `PENDING` bookings older than 2 minutes.
- **Payment captured after the hold expired**: if inventory can be re-acquired, confirm; otherwise mark `FAILED` and trigger an automatic full refund (`REFUND_PENDING`).
- **Amount mismatch** (fetched payment amount ≠ frozen total): don't confirm; alert and audit.
- **Webhook replay**: `payment_events.gateway_event_id` is unique → duplicates are ignored.
- Card data never touches WingSprint; only Razorpay ids and statuses are stored.
- Refunds: created through the gateway with `notes.bookingId`; `refund.processed` → `REFUNDED`; `refund.failed` → admin queue.

## 9. External integrations

| Integration | Mode at MVP | Notes |
|---|---|---|
| Flight inventory | `DemoFlightProvider` (own catalogue, labelled "Demo inventory") | Amadeus Self-Service decommissioned July 2026; Enterprise or a consolidator needs a contract |
| Hotel inventory | `DemoHotelProvider` (own catalogue, labelled) | TBO/TripJack need a signed agent agreement |
| Payments | Razorpay **test mode** via the official Node SDK | Needs test key id/secret + webhook secret (free account) |
| Maps | Google Maps Embed API with a **new, referrer-restricted** key from env; static fallback (address + "Open in Maps" link) when there's no key | The key currently in source must be rotated |
| Email | `EmailSender` port: `ConsoleEmailSender` (dev) and an SMTP/API adapter (prod, optional) | |
| LLM | `LlmClient` port; Anthropic Claude via the official SDK as the default adapter; model id from env; feature disabled when there's no key | Optional feature |
| Images | Seed images from Unsplash with attribution; production should self-host or proxy | |

## 10. Background jobs

Implemented with `@nestjs/schedule` inside the API process. A Postgres advisory lock per job ensures only one instance runs each tick when scaled horizontally.

| Job | Schedule | Purpose |
|---|---|---|
| `expire-holds` | every 1 min | Release expired holds; `PENDING → FAILED` where unpaid |
| `reconcile-payments` | every 2 min | Poll Razorpay for `PENDING` bookings older than 2 min |
| `dispatch-outbox` | every 10 s | Deliver outbox events → in-app notifications + email |
| `materialise-schedules` | daily | Generate the next 90 days of `flight_schedules` from recurring patterns (reuses the existing generator) |
| `price-alerts` (P2) | hourly | Compare saved-item price snapshots with current prices |

## 11. Notification architecture

Transactional **outbox**: domain transactions insert `outbox_events` rows; the dispatcher turns them into `notifications` (in-app) and emails through `EmailSender`, retrying with backoff and recording failures. The SPA polls `GET /notifications?unread=true` (Server-Sent Events can come later).

## 12. Error handling

- One error envelope for every non-2xx response:
  `{ "statusCode": 409, "error": "Conflict", "code": "OFFER_PRICE_CHANGED", "message": "...", "details": {...}, "requestId": "..." }`
- Domain errors (`OfferExpired`, `InsufficientInventory`, `InvalidTransition`, `PaymentVerificationFailed`) map to 4xx with stable `code`s the UI can handle.
- Unknown errors → 500 with a generic message; the stack trace is logged with the `requestId` and never returned.
- The SPA's error interceptor shows toasts for 5xx/network errors, triggers a refresh on 401, and leaves other 4xx to the calling feature for inline handling.

## 13. Security architecture

| Control | Implementation |
|---|---|
| Secrets | Env vars only, validated at boot; `.env.example` with placeholders; rotate the leaked JWT secret, DB password and Maps key |
| Input | Global `ValidationPipe({ whitelist, forbidNonWhitelisted, transform })`; explicit DTOs for query strings |
| SQL | Query-builder parameters only; never interpolate input into SQL |
| AuthN/AuthZ | JWT + rotating refresh cookie; `RolesGuard`; ownership checks; deny by default (global guard + `@Public()`) |
| Transport/headers | HTTPS in prod; Helmet; CORS allow-list from env |
| Abuse | `@nestjs/throttler`; per-user AI quotas |
| Payments | HMAC verification of the checkout signature and webhooks (raw body, constant-time compare); amount computed server-side |
| Data | No password/hash in responses; minimal PII in logs; passport numbers optional and masked in the UI |
| Audit | `audit_logs` for admin actions, booking transitions, refunds, role changes |
| Dependencies | `npm audit` in CI; lockfiles committed |

## 14. Scalability considerations

- The API is stateless (apart from the scheduler, which is protected by advisory locks) → scale horizontally behind a load balancer.
- Search results cacheable by query hash (in-memory LRU first, Redis later) with a short TTL; live providers would need caching for cost and quotas.
- Indexes on search paths (route + departure date, city + dates); pagination on every list endpoint.
- Inventory contention handled with row locks and short transactions; a demo workload won't come near Postgres limits.
- When needed: Redis for cache/throttling, a real queue (BullMQ) for jobs, read replicas for admin analytics, a CDN for the SPA and images.
- Provider adapters isolate third-party latency: timeouts, circuit breaker, partial results when several providers are configured.

## 15. Dependencies to add (each confirmed in its milestone)

| Package | Side | Why |
|---|---|---|
| `@nestjs/config` | API | Typed env config and validation |
| `@nestjs/jwt` | API | Replaces manual `jsonwebtoken` usage (same algorithm) |
| `@nestjs/throttler` | API | Rate limiting |
| `helmet`, `cookie-parser` | API | Security headers; refresh cookie |
| `@nestjs/schedule` | API | Background jobs |
| `razorpay` | API | Official SDK |
| `@anthropic-ai/sdk` (optional) | API | AI assistant adapter |
| `@angular/cdk` | Web | Accessible overlays, focus management, virtual scroll |
| `@playwright/test` | Dev | End-to-end journeys |
| `angular-eslint` | Dev | Frontend lint |
