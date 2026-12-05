# WingSprint — Implementation Roadmap

> Status: **M0 complete (2026-12-05); M1 next, awaiting approval.** Live progress: [PROJECT_STATUS.md](PROJECT_STATUS.md)
> Inputs: [PROJECT_AUDIT.md](PROJECT_AUDIT.md) · [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md) · [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) · [DATABASE_DESIGN.md](DATABASE_DESIGN.md) · [API_SPECIFICATION.md](API_SPECIFICATION.md)
> Effort is in **engineer-days for one experienced full-stack developer**, given as a range. These are planning estimates, not commitments.

## Overview

| # | Milestone | Priority | Complexity | Effort (days) | Depends on |
|---|---|---|---|---|---|
| M0 | Foundation & security hardening ✅ done | **P0** | M | 4–6 | — |
| M1 | Search: flights & stays + design-system foundation | **P0** | L | 7–10 | M0 |
| M2 | Wishlists & favourites | **P0** | M | 3–5 | M0, M1 |
| M3 | Booking lifecycle (holds, state machine, idempotency) | **P0** | L | 5–7 | M1 |
| M4 | Razorpay payments (test mode) | **P0** | M–L | 4–6 | M3 |
| M5 | Checkout UX, My Bookings, MVP end-to-end tests | **P0** | M | 3–5 | M4 |
| | **MVP subtotal** | | | **26–39** | |
| M6 | Account: profile, saved travellers, password reset, cancellations & refunds | P1 | M | 4–6 | M5 |
| M7 | Smart trip planner | P1 | L | 5–7 | M2, M5 |
| M8 | Discovery + admin dashboard & audit logs | P1 | L | 6–8 | M5 |
| M9 | Notifications + UI/UX & accessibility completion | P1 | M | 4–6 | M5 |
| M11 | Portfolio & deployment readiness | P1 | M | 3–4 | M5 (repeated after M9) |
| | **Release 2 subtotal** | | | **22–31** | |
| M10 | AI travel assistant + price alerts | P2 | M | 5–8 | M7 |
| | **Total** | | | **≈ 53–78** | |

M11 is numbered last but **scheduled before M10**: once the MVP works, being deployable matters more than AI.

```mermaid
gantt
  dateFormat  X
  axisFormat %s
  title Sequence (relative engineer-days, upper estimates)
  section MVP (P0)
  M0 Foundation        :m0, 0, 6
  M1 Search + DS       :m1, after m0, 10
  M2 Wishlists         :m2, after m1, 5
  M3 Booking lifecycle :m3, after m1, 7
  M4 Payments          :m4, after m3, 6
  M5 Checkout + E2E    :m5, after m4, 5
  section Release 2 (P1)
  M6 Account + refunds :m6, after m5, 6
  M7 Trip planner      :m7, after m6, 7
  M8 Discovery + Admin :m8, after m7, 8
  M9 Notifications + UX:m9, after m8, 6
  M11 Deploy + docs    :m11, after m9, 4
  section P2
  M10 AI + alerts      :m10, after m11, 8
```

Every milestone has the same definition of done: backend + frontend + migrations + tests; typecheck, lint, unit and integration tests and the **production build green on both apps**; docs updated; and [PROJECT_STATUS.md](PROJECT_STATUS.md) updated with **actual** results.

---

## M0 — Foundation & security hardening (P0)

**Objective**: make the codebase safe to run, test and change. No new product features.

**Backend**
- `@nestjs/config` with env validation; `.env.example`; remove the hardcoded DB credentials and JWT secret ([app.module.ts](../wingsprint-backend/src/app.module.ts), [auth.service.ts](../wingsprint-backend/src/auth/auth.service.ts), [auth.guard.ts](../wingsprint-backend/src/auth/auth.guard.ts)).
- Global `ValidationPipe`, `ClassSerializerInterceptor`, an exception filter with the error envelope, Helmet, a CORS allow-list, throttling on auth routes.
- **Fix the SQL injection** in [airports.service.ts](../wingsprint-backend/src/airports/airports.service.ts) (parameterised ranking); remove the duplicate `Airport` entity class.
- **Stop exposing password hashes** (`select: false` + response DTOs); lock down `/user/*` (move to `/me`, remove the duplicate create route).
- `role` column + `RolesGuard`; put every catalogue mutation and seed route behind `ADMIN` (temporary until M8 moves them to `/admin`).
- `@nestjs/jwt`; deny-by-default global guard with `@Public()`.
- TypeORM data source + **baseline migration**; `synchronize` off outside local dev; `migration:run` / `seed:*` scripts.
- Unique constraints on `users.email` / `username` (the migration checks for duplicates first).
- Fix the test setup: Jest `moduleNameMapper` for `src/`, repository mocks, a working e2e spec against a disposable test DB.
- A `lint` script without `--fix` (CI-safe) plus `format`; fix the non-Prettier lint errors.

**Frontend**
- `environments/` (API base URL); one `ApiClient` base; an **HTTP interceptor** that adds the Bearer token and handles 401.
- Fix the deep-link bug in [app.service.ts](../booking-app/src/services/app.service.ts); fix the `authToken`/`token` key mismatch in hotel booking; check token expiry in the guard; make home, search and details **public**.
- Move the Maps key to env-driven config (with a fallback link when it's absent); remove the `console.log` of login credentials.
- Fix the broken spec (`SignupComponent` → `SignUpComponent`); add `angular-eslint` with a `lint` target.
- Make the **production build pass** by extracting shared styles into `styles/tokens.scss` + partials so component stylesheets fit the budget (no budget increases).

**Repo / infra**
- Single git repo at `WingSprint/` with the first commit of the backend *(needs approval)*.
- `docker-compose.yml` with Postgres for dev and test.
- GitHub Actions CI: install, typecheck, lint, test, build for both apps.

**Database changes**: baseline migration; `users.role`, `users.isActive`, unique indexes.

**Acceptance criteria**
- No secret in source (checked by a grep step in CI); the app fails fast when a required env var is missing.
- Audit findings S1–S8 fixed, each covered by a test (e.g. an SQL-injection payload in `q` returns normal results; `GET /me` never contains `password`; an unauthenticated `DELETE` returns 401; a non-admin gets 403).
- Production builds, lint and all tests pass in CI.

**Testing**: unit tests for AuthService, UsersService and AirportsService; integration tests for the auth routes and guards against a real Postgres.

---

## M1 — Search: flights & stays + design-system foundation (P0)

**Objective**: correct, honest, filterable search on the new visual foundation.

**Backend**
- `FlightInventoryProvider` / `HotelInventoryProvider` ports; `DemoFlightProvider` built on the existing tables; materialise `flight_schedules` for 90 days (reusing the existing generator); signed offer ids.
- `GET /flights/search` (one-way + round trip, passengers, cabin, filters, sort, facets, pagination); offer detail + re-price.
- `GET /hotels/search` rebuilt on the query builder (fixes the raw-SQL filters), with date-based availability from `hotel_room_inventory`, cancellation policies and facets.
- Demo inventory v2 seed: Indian metros and leisure destinations (DEL, BOM, BLR, MAA, HYD, CCU, GOI, COK, JAI, IXZ, SXR…) plus short-haul (DXB, SIN, BKK, KUL, CMB, MLE), realistic INR price bands, airline codes, baggage and fare rules. Old demo rows deactivated, not deleted.
- Money in paise; timezone-correct times.

**Frontend**
- Design tokens (colour, type scale, spacing, radius, elevation) and base components: button, input, select, date-range picker, passenger/room selector, chip, badge, price, rating, card, skeleton, empty state, toast, provider badge.
- New search widget (flights/stays tabs) with URL-driven state; results pages with working filters, sort and pagination; flight details (fare breakdown, baggage, rules); hotel details with room selection and policies.
- One typed `Flight`/`Offer` model; shared pipes (INR, duration, local time).
- Loading, empty and error states on every search view; "Demo inventory" badge visible.

**Database**: `cabin`, paise columns, `timestamptz`, `hotel_room_inventory`, FKs from flights to airports, search indexes.

**Acceptance**: a BLR→GOI round trip for 2 adults returns dated offers with INR prices; every filter changes the results on the server; refreshing a results URL restores the same results; the hotel amenity filters and price sorts work; the Lighthouse accessibility score of the results page is measured and recorded.

**Testing**: unit (offer signing, pricing, filter/sort), integration (search endpoints with seeded data), component tests for the search form and filters.

---

## M2 — Wishlists & favourites (P0)

**Objective**: the differentiator — persistent, organised saving.

- **Backend**: `wishlists`, `wishlist_items`; CRUD, move, de-duplication, `saved/status`, merge-guest; migrate `favourites` into default wishlists; retire `/hotel/favourite*`.
- **Frontend**: heart button (optimistic update with rollback), a "save to…" sheet for picking a list, Wishlists page and detail, guest favourites stored locally and merged at login; all existing `localStorage` favourites logic replaced.
- **Database**: new tables + backfill migration.
- **Acceptance**: saved items persist across devices; the heart state is correct on results and detail pages; saving a duplicate is a no-op; a user can't read or modify another user's wishlist (test).
- **Testing**: unit + integration (ownership, de-duplication, merge); E2E journey 1.

---

## M3 — Booking lifecycle (P0)

**Objective**: correct bookings, no double-selling, and no client-side "confirmed".

- **Backend**: `bookings`, `booking_items`, `booking_travellers`, `booking_events`, `inventory_holds`, `idempotency_keys`; `BookingStateMachine`; create (DRAFT, re-price), travellers, checkout (transactional hold with row locks); `expire-holds` job; booking references; legacy `hotel_bookings` frozen.
- **Frontend**: checkout stepper (review → travellers → payment placeholder); handling for price changes and expired offers.
- **Acceptance**: two concurrent checkouts for the last seat → exactly one succeeds (integration test with parallel requests); an expired hold restores inventory; retrying with the same `Idempotency-Key` returns the same response; an illegal transition is rejected.
- **Testing**: state-machine unit tests (every transition), concurrency integration tests, job tests.

---

## M4 — Razorpay payments, test mode (P0)

**Objective**: a real payment flow with the server as the source of truth.

- **Backend**: `PaymentGateway` port + `RazorpayGateway` (official SDK); order creation during checkout; `/payments/verify` (HMAC + fetch + amount check); `/webhooks/razorpay` (raw body, HMAC, de-duplication); `reconcile-payments` job; payment retry; `payments` and `payment_events` tables.
- **Frontend**: Razorpay Checkout integration, a "TEST MODE" banner, and a payment status page that polls the booking status (never trusting the client callback alone).
- **Needed from you**: a Razorpay account with **test** key id, key secret and webhook secret; for local webhooks, a tunnel URL (or webhooks triggered manually from the dashboard).
- **Acceptance**: a successful test payment confirms the booking; a tampered signature → 402 and no confirmation; a replayed webhook is a no-op; closing the tab after paying still ends `CONFIRMED` (via webhook or reconciliation); a failed payment releases the hold on expiry.
- **Testing**: unit (signature verification with known vectors), integration (verify + webhook with fixtures), mocked gateway in CI; one manual test-mode run recorded in the status file.

---

## M5 — Checkout UX, My Bookings, MVP end-to-end (P0)

**Objective**: close the MVP loop and prove it with tests.

- **Frontend**: My Bookings list and detail (timeline, items, travellers, payments); confirmation page; the navbar profile menu points to real routes.
- **Backend**: list/detail endpoints with pagination.
- **Quality**: Playwright E2E for journeys 1 and 2 (including payment failure and hold expiry) against a seeded test stack with a mocked gateway; README quick start.
- **Acceptance**: every P0 requirement in the PRD is met or explicitly deferred; the E2E suite is green in CI.

---

## M6 — Account, saved travellers, cancellations & refunds (P1)

Profile edit, change password, forgot/reset password (email through the console adapter in dev), saved travellers used at checkout, cancellation quote + cancel, refunds through the gateway, `refund.processed` handling, refund status on the booking detail page. **Acceptance**: journey 4 passes end to end in test mode.

## M7 — Smart trip planner (P1)

`trips`, `trip_members`, `itinerary_items`; create a trip from scratch or from a wishlist; day-by-day itinerary editor (add, reorder, notes, estimated costs); attach bookings; budget summary (budget vs. estimated vs. booked) and progress checklist. **Acceptance**: journey 3 passes; budget totals are computed on the server and covered by tests.

## M8 — Discovery + admin dashboard & audit logs (P1)

Destinations (catalogue, featured/trending, detail pages, unified suggestions) replacing the hardcoded homepage cards. A role-guarded admin area: stats, users, bookings, payments, refunds, catalogue CRUD, demo seeding, and `audit_logs` written for every admin and payment-critical action. **Acceptance**: journey 5 passes; a non-admin gets 403 on every `/admin` route (table-driven test).

## M9 — Notifications + UI/UX & accessibility completion (P1)

Outbox + in-app notifications + email adapter; a notification bell. A full design-system pass over every screen: keyboard navigation, focus management, ARIA, contrast, mobile layouts at 360/768/1280 px. **Acceptance**: axe checks in E2E report 0 serious/critical violations; Lighthouse mobile scores **measured and recorded** (not claimed in advance).

## M11 — Portfolio & deployment readiness (P1)

`README.md`, `docs/PORTFOLIO_CASE_STUDY.md`, `docs/DEPLOYMENT_GUIDE.md`; a production Docker image for the API; static hosting for the SPA; managed Postgres; migrations run in the release step; secrets in the platform's secret store; health checks; an error-tracking hook; a seeded demo account (safe demo credentials only); screenshots taken from the running app. **Acceptance**: a fresh environment can be deployed by following the guide, and the demo works end to end in test mode.

## M10 — AI travel assistant + price alerts (P2)

`LlmClient` port (provider key server-side, model id from env); prompts with a structured JSON output schema, grounded on catalogue data (destinations, demo fares, hotel price bands); everything not from the catalogue labelled "estimate"; editable itinerary saved into a trip; per-user daily quota and token caps; a graceful "assistant unavailable" state. A price-alerts job on saved items. **Acceptance**: the assistant never states availability; responses validate against the schema (tests with a mocked LLM); the quota is enforced.

---

## Recommended order and rationale

1. **M0 first, without exception** — there are critical vulnerabilities and no working quality gates, and every later milestone needs config, migrations and tests.
2. **M1 before M2/M3** — wishlists and bookings both need a stable offer model (signed, dated offers) and the new UI foundation.
3. **M3 → M4 → M5** make the booking/payment core correct before adding breadth.
4. **P1 milestones** add the planning experience (M7) and operations (M8) on top of a trustworthy core.
5. **AI last** — it's an enhancement and depends on trips and catalogue data.

## Keep, refactor, complete, build, postpone

| Unchanged | Refactored | Completed | Built from scratch | Postponed |
|---|---|---|---|---|
| Framework choices; Angular strict TS config; bcrypt hashing; airport autocomplete UX pattern; hotel/room/amenity/review model; flight inventory model | Auth & config; airports module; flight search response; hotel search query; frontend services/models; styles → tokens | Flight & hotel search, details, signup/login UX, favourites page, navbar routes, loading/error states | Wishlists, bookings, payments, trips, discovery, admin, notifications, AI | Live inventory providers, multi-city, group roles, multi-currency, native apps, price-alert emails (until P2) |
