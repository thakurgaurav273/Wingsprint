# WingSprint — Project Audit (Phase 0)

> Audit date: 2026-12-05 · Scope: entire `/WingSprint` workspace · Method: full read of every source file in both apps, plus real runs of typecheck, lint, unit tests and production builds.
> **No source code was modified during this audit.** Secrets found in the code are referred to by location only; their values are intentionally not reproduced here.

---

## 1. Executive summary

WingSprint is an early-stage **Angular 19 SPA + NestJS 11 REST API + PostgreSQL (TypeORM)** travel app. It has a credible visual starting point (13 routed screens, a Figma-derived look) and a reasonable relational core for flights (template → recurring pattern → schedule → class inventory) and hotels (hotel → rooms / amenities / reviews / bookings).

However, it is **not demonstrable as a booking product today**:

| Area | Verdict |
|---|---|
| Search (flights/hotels) | Works for the happy path against seeded demo data; flight-side filters are UI-only; several hotel filters/sorts are very likely to throw SQL errors |
| Favourites | Stored in browser `localStorage` only — the backend favourites API exists but is never called |
| Booking | Flight booking is **fully mocked** (`alert('Booking confirmed! (Mock)')`); hotel booking is written straight to `confirmed` with **no payment, no auth, no inventory check** |
| Payments | **No Razorpay (or any payment) integration exists** — no dependency, no code, no config |
| Auth | Register/login with bcrypt + JWT works, but secrets are hardcoded, tokens are never sent by the frontend, and almost no endpoint is protected |
| Security | **Critical issues**: SQL injection, password hashes exposed by public endpoints, hardcoded DB password / JWT secret / Maps API key, unauthenticated admin & delete endpoints, no input validation pipe |
| Quality gates | Frontend **production build fails**; frontend test suite **cannot compile**; backend **8/9 test suites fail**; backend lint **1,719 problems** |
| Docs / deploy | Only framework-generated boilerplate READMEs; no env config, no migrations, no Docker/CI/deploy config |

**Overall health: 3/10 — a promising UI prototype with a partial backend.** The stack is sound and worth keeping; the work ahead is mainly *completing and hardening*, not rewriting.

---

## 2. Repository structure

```
WingSprint/                     (not a git repo itself)
├── booking-app/                Angular 19 frontend  (own git repo, 7 commits, many uncommitted/untracked changes)
│   ├── src/app/                root component, routes, config, auth guard, pipe
│   ├── src/pages/              13 page components (home, search-results, flight-details, flight-booking,
│   │                           hotel-search-results, hotel-details, hotel-booking, favourites, login,
│   │                           signup, forgot-password, landing [unused])
│   ├── src/components/         navbar, footer, banner (search widget), flight-card, drop-down, models/
│   ├── src/services/           auth, app (UI state), search (in-memory), flights, hotels, airport
│   └── src/assets/             logos, icons, hero images
├── wingsprint-backend/         NestJS 11 API  (own git repo, branch `main`, **zero commits** — everything untracked)
│   ├── src/auth/               register/login, JWT guard
│   ├── src/user/               user CRUD
│   ├── src/airports/           airport catalogue + search
│   ├── src/flight/             flight templates, recurring patterns, schedules, seat classes
│   ├── src/hotel/              hotels, rooms, amenities, reviews, hotel bookings, favourites
│   └── test/                   default e2e spec (broken)
└── docs/                       this audit and the planning documents
```

Observations
- Two independent git repos; the backend has never been committed. **Risk of data loss** and no history. Recommend a single monorepo at `WingSprint/` (needs approval — see §12).
- No `.env`, `.env.example`, `docker-compose`, CI workflow, or deployment config anywhere.

---

## 3. Technology stack (verified from `package.json` and the installed toolchain)

| Layer | Technology | Version | Notes |
|---|---|---|---|
| Runtime | Node.js | 24.1.0 (local) | npm 11.6.1 |
| Frontend framework | Angular (standalone components, signals, new control flow `@if`) | ^19.2 | `strict: true`, `strictTemplates: true` — good |
| Frontend styling | SCSS per component, Montserrat (Google Fonts) | — | No design tokens; a 21-line global stylesheet |
| Frontend state | Component fields + a signals-based `AppService` + an in-memory `SearchService` | — | No store; search state lost on refresh |
| Frontend HTTP | `HttpClient` | — | **No interceptor** (token never attached); base URL hardcoded `http://localhost:3000` in 4 services; no `environments/` |
| Frontend tests | Karma + Jasmine | karma 6.4 / jasmine 5.6 | Default "should create" specs only |
| Backend framework | NestJS (Express) | ^11.0.1 | |
| ORM / DB | TypeORM → PostgreSQL | typeorm ^0.3.27, pg ^8.16 | `synchronize: true`, `autoLoadEntities: true`, `logging: true` |
| Auth | `jsonwebtoken` + `bcrypt` (manual, not `@nestjs/jwt`/passport) | jwt ^9, bcrypt ^6 | |
| Validation | `class-validator` / `class-transformer` | ^0.14 / ^0.5 | Decorators exist but **no `ValidationPipe` is registered** → validation never runs |
| Backend tests | Jest + ts-jest + supertest | jest ^30 | Default scaffold specs |
| Lint/format | ESLint 9 flat config (typescript-eslint recommendedTypeChecked) + Prettier | — | Frontend has **no lint target** |
| Payments | — | — | **Not present** |
| AI | — | — | **Not present** |
| Maps | Google Maps Embed URL built client-side | — | API key hardcoded in source |

---

## 4. Architecture as implemented

```mermaid
flowchart LR
  subgraph Browser["Angular 19 SPA (localhost:4200)"]
    Pages[Pages] --> Svc[Services<br/>auth · flights · hotels · airport · search]
    Svc --> LS[(localStorage<br/>token · user · hotelFavourites · flightFavourites)]
  end
  Svc -- "HTTP, no auth header" --> API
  subgraph API["NestJS 11 (localhost:3000)"]
    Auth[AuthModule] --> UserSvc[UserService]
    User[UserModule]
    Air[AirportsModule]
    Fl[FlightModule]
    Ho[HotelModule<br/>hotels · rooms · amenities · reviews · bookings · favourites]
  end
  API -- "TypeORM, synchronize:true" --> PG[(PostgreSQL 'wingsprint'<br/>hardcoded credentials)]
  Browser -. "iframe embed, key in source" .-> GMaps[Google Maps Embed]
  Browser -. "hotlinked images" .-> Unsplash[images.unsplash.com]
```

There are no background jobs, queues, caches, notification channels, or external inventory providers.

---

## 5. Module-by-module classification

Legend: **COMPLETE** · **PARTIAL** (partially implemented) · **UI ONLY** · **MOCK DATA** · **NOT IMPLEMENTED** · **BROKEN** · **NEEDS REFACTORING**

### 5.1 Backend

| Module / feature | Status | Evidence |
|---|---|---|
| Health `GET /` | COMPLETE | returns "Hello World!" |
| Register `POST /auth/register` | PARTIAL / NEEDS REFACTORING | Works (bcrypt cost 10, duplicate-email check). Validation decorators are inert (no pipe). Response strips the password hash. |
| Login `POST /auth/login` | PARTIAL | bcrypt compare + JWT (1h). Secret hardcoded at [auth.service.ts:68](../wingsprint-backend/src/auth/auth.service.ts:68) and [auth.guard.ts:25](../wingsprint-backend/src/auth/auth.guard.ts:25). No refresh token, no revocation, no rate limit. |
| `AuthGuard` | PARTIAL | Correct Bearer parsing; used on **one** route only (`GET /user`). No roles. |
| User CRUD `/user/*` | BROKEN (security) | `POST /user/create` returns the bcrypt hash; `GET /user/:id` (unguarded) and `GET /user` return full entities **including password hashes**; `DELETE /user/:id` unguarded; `PATCH` is a no-op; `GET /user/email/:id` reads a param `email` that doesn't exist ([user.controller.ts:27-30](../wingsprint-backend/src/user/user.controller.ts:27)). |
| Airports search `GET /airports/search` | PARTIAL / **BROKEN (security)** | Functionally fine, but the query `q` is string-interpolated into `ORDER BY` → **SQL injection** ([airports.service.ts:93-101](../wingsprint-backend/src/airports/airports.service.ts:93)). |
| Airports CRUD / bulk / nearby / seed | PARTIAL | All unauthenticated. `nearby` uses `getRawMany()` then reads `airport.latitude`, but raw rows are prefixed `airport_latitude` → distance is `NaN` → always empty (static analysis). Seed has 15 airports, only DEL and BOM in India. |
| Airport entity | NEEDS REFACTORING | `Airport` is declared **twice** with `@Entity('airports')` — in [dto/create-airport.dto.ts](../wingsprint-backend/src/airports/dto/create-airport.dto.ts:6) and [entities/airport.entity.ts](../wingsprint-backend/src/airports/entities/airport.entity.ts:3). The module registers the DTO copy and the service injects the entity copy; this only works because Nest's repository token is name-based. |
| Flight catalogue model | PARTIAL — **worth preserving** | `Flight` → `FlightClassTemplate`, `FlightRecurringPattern`, `FlightSchedule` → `FlightScheduleClass`. A good inventory model for an internal/demo provider. |
| Flight search `POST /flight/filterFlight` | PARTIAL / MOCK DATA | Searches concrete schedules first, then falls back to recurring patterns and returns a *different response shape* ("virtual" flights keyed by template id, not by date). One-way only, no passengers/cabin/return, no pagination, `console.log` debugging. Schedules are never generated (generator not exposed), so the fallback path is the only one ever used. |
| Flight create / schedule / pattern | PARTIAL | No DTO validation; `effectiveUntil` is optional in the DTO but `nullable: false` in the entity ([flight.entity.ts:103](../wingsprint-backend/src/flight/entities/flight.entity.ts:103)) → insert fails when omitted. `scheduleFlightInstance` dereferences `flight!` without a 404. |
| Flight update / delete | NOT IMPLEMENTED | Return placeholder strings ("This action updates a #id flight"); `findOne` returns `"Hello"`. |
| Seat booking (`bookSeats`) | NOT IMPLEMENTED (unexposed) / BROKEN | No route; read-modify-write without a transaction or lock → overselling under concurrency; saves `null` if the class is missing. |
| Flight seed | MOCK DATA | 8 international routes priced in USD, all using `assets/emirates.png` as the logo. No Indian domestic routes. |
| Hotel search `GET /hotel/search` | PARTIAL / likely BROKEN for some filters | City/country/stars/rating/price-range work. The breakfast/parking/wifi filters and the `price_low`/`price_high` sorts use raw SQL with an unquoted camelCase column (`a.hotelId`, `r.hotelId`). PostgreSQL folds it to `hotelid`, which doesn't exist → **runtime SQL error** (static analysis, high confidence; not runtime-verified — see §9). Query-string numbers/booleans are never converted because there's no ValidationPipe. `freeCancellation` is accepted but ignored. |
| Hotel detail / rooms / amenities / reviews | PARTIAL — **worth preserving** | Solid basics; creating a review recomputes the average rating. Create/update/delete are unauthenticated; reviews accept any `userName`. |
| Hotel booking `POST /hotel/booking` | BROKEN (business logic) | Server-side price calculation (good), but: status set to `confirmed` immediately, no payment, no auth, client-supplied `userId`, **no availability check or decrement**, no transaction, and `checkOut < checkIn` produces a **negative total** (`Math.ceil(negative) \|\| 1`). |
| Booking read endpoints | BROKEN (security) | `GET /hotel/booking/:id` and `GET /hotel/bookings/user/:userId` are unauthenticated → anyone can read anyone's bookings (IDOR). |
| Favourites API | PARTIAL / unused | Add/remove/list exist but are unauthenticated (IDOR) and **never called by the frontend**. `favourites.userId` is `uuid` while `users.id` is `integer` → it will fail as soon as a real user id is sent. |
| Payments / refunds | NOT IMPLEMENTED | — |
| Wishlists, trips, itineraries, destinations, notifications, price alerts, admin, audit log, AI | NOT IMPLEMENTED | — |
| Config / env | NOT IMPLEMENTED | All config hardcoded in [app.module.ts:13-23](../wingsprint-backend/src/app.module.ts:13). |
| Migrations | NOT IMPLEMENTED | `synchronize: true` mutates the schema on every boot. |

### 5.2 Frontend

| Screen / feature | Status | Evidence |
|---|---|---|
| App shell, navbar, footer | PARTIAL | Profile menu links to `/account`, `/bookings`, `/settings` — **routes don't exist** (fall through to `**` → home). Footer is static. |
| Global redirect bug | BROKEN | The `AppService` constructor calls `router.navigate(['/'])` whenever a user is in `localStorage` ([app.service.ts:27](../booking-app/src/services/app.service.ts:27)) → **every page refresh or deep link while logged in bounces to home**. |
| Route guard | PARTIAL | Only checks that a token string exists; ignores expiry. The whole app, including the homepage, is behind login (bad for discovery and SEO). |
| Login | PARTIAL | Works; errors only go to `console`; the carousel references missing images `carousel2.jpg` / `carousel3.jpg`. |
| Signup | COMPLETE (basic) | Reactive form with password/age validation, maps to the backend DTO, shows server errors. |
| Forgot password | UI ONLY | No backend. |
| Home / landing | UI ONLY / MOCK DATA | Hardcoded destinations (Melbourne, Paris, London, Columbia) and prices in `$`. `LandingComponent` is unused. |
| Search widget (banner) | PARTIAL | Airport autocomplete with debounce + `switchMap` (good). Hotel mode reuses the *airport* field: picking a suggestion sends `city="Istanbul (IST)"` → no hotel matches ([banner.component.ts:176](../booking-app/src/components/banner/banner.component.ts:176)). Uses `alert()` for validation. Passengers/cabin not captured. |
| Flight search results | PARTIAL / UI ONLY filters | Calls the API on load; **every filter and sort (price, time, rating, airline, trip type) is UI only**. The airline list is hardcoded (including the typo "Emirated"). Makes an extra unused `getAllFlights()` call. Search state lives in an in-memory service → lost on refresh. |
| Flight card | PARTIAL | Favourite heart toggles a local boolean only. `getRatingText()` always returns `'Poor'`. Duration computed from pattern times (ignores timezones). |
| Flight details | PARTIAL / MOCK DATA | Real flight template, but the rating `4.2 (54)`, policies, gallery and the flight date (always *today*) are hardcoded. |
| Flight booking / checkout | **MOCK DATA** | Hardcoded "saved Visa ·4321" card ([flight-booking.component.ts:22-24](../booking-app/src/pages/flight-booking/flight-booking.component.ts:22)); `processPayment()` shows `alert('Booking confirmed! (Mock)')` ([line 165](../booking-app/src/pages/flight-booking/flight-booking.component.ts:165)). Social logins are `console.log` stubs. Price computed client-side. |
| Hotel search results | PARTIAL | Wired to the API including filters and sort; motels/resorts tabs and amenity checkboxes are UI only; silently falls back to "all hotels" on error (hides failures). |
| Hotel details | PARTIAL | Real data: gallery, amenities, rooms, reviews. The Google Maps Embed URL contains a **hardcoded API key** ([hotel-details.component.ts:198](../booking-app/src/pages/hotel-details/hotel-details.component.ts:198)). Favourite = `localStorage`. |
| Hotel booking | PARTIAL / BROKEN | Calls the real API, but checks `localStorage('authToken')` while login stores `'token'` ([hotel-booking.component.ts:64](../booking-app/src/pages/hotel-booking/hotel-booking.component.ts:64)) → always "not logged in"; never sends `userId`; shows success with no payment. |
| Favourites page | PARTIAL / local only | Reads ids from `localStorage` and filters `GET /hotel` client-side; flight favourites are never written anywhere, so that tab is always empty. |
| My bookings, profile, settings, trips, discover, admin, payment status | NOT IMPLEMENTED | — |
| Loading / empty / error states | PARTIAL | Hotel pages have `isLoading`; flight pages have none; errors are logged, never shown. |
| Accessibility | NEEDS REFACTORING | **0** `aria-*` attributes in the codebase; 14 `(click)` handlers on non-button elements (`div`/`span`/`li`/`a`); 18 of 81 `<img>` lines without `alt`. |
| Responsiveness | PARTIAL | 57 `@media` rules plus a JS-driven `isMobileView` signal. Not verified on devices. |
| Currency / locale | NEEDS REFACTORING | `$` everywhere (26 occurrences of `${{`); the target market is India (₹/INR). |

---

## 6. Data model as implemented

```mermaid
erDiagram
  users { int id PK varchar email "not unique" varchar password "bcrypt" }
  airports { uuid id PK varchar code UK }
  flights { uuid id PK varchar flightNumber UK varchar originAirport "IATA, no FK" }
  flight_class_templates { uuid id PK uuid flightId FK decimal basePrice }
  flight_recurring_patterns { uuid id PK uuid flightId FK time departureTime }
  flight_schedules { uuid id PK uuid flightId FK timestamp departureTime "no tz" }
  flight_schedule_classes { uuid id PK uuid scheduleId FK int availableSeats }
  hotels { uuid id PK varchar city decimal rating }
  hotel_rooms { uuid id PK uuid hotelId FK int availableRooms "never decremented" }
  hotel_amenities { uuid id PK uuid hotelId FK }
  hotel_reviews { uuid id PK uuid userId "no FK, wrong type" }
  hotel_bookings { uuid id PK uuid userId "no FK, wrong type" varchar status }
  favourites { uuid id PK uuid userId "no FK, wrong type" uuid itemId "polymorphic" }

  flights ||--o{ flight_class_templates : has
  flights ||--o{ flight_recurring_patterns : has
  flights ||--o{ flight_schedules : has
  flight_schedules ||--o{ flight_schedule_classes : has
  hotels ||--o{ hotel_rooms : has
  hotels ||--o{ hotel_amenities : has
  hotels ||--o{ hotel_reviews : has
```

Data-integrity problems
1. **`users.email` and `users.username` have no unique constraint.** Uniqueness is only checked in application code (race-prone).
2. **User id type mismatch**: `users.id` is `integer`; every `userId` elsewhere is `uuid`, with no foreign keys.
3. `hotel_bookings`, `favourites` and `hotel_reviews` have **no FK constraints** to hotels/rooms/users.
4. `flights.originAirport/destinationAirport` are free-text IATA codes with no FK to `airports.code`.
5. Money is stored as `decimal(10,2)`, but TypeORM returns decimals as **strings** (the frontend compensates with `Number(...)`); there's no currency column.
6. Flight times are `timestamp` without time zone, combined with dates using the **server's local timezone**.
7. `simple-array` (comma-joined text) is used for `images` and `daysOfWeek`; it breaks if a URL contains a comma.
8. No indexes besides primary keys and unique columns (for example none on `flights(originAirport, destinationAirport)`, `hotels(city)` or `hotel_bookings(userId)`).

---

## 7. Security observations

| # | Severity | Finding | Location |
|---|---|---|---|
| S1 | **Critical** | SQL injection via the airport search term interpolated into `ORDER BY` | [airports.service.ts:93-101](../wingsprint-backend/src/airports/airports.service.ts:93) |
| S2 | **Critical** | Password hashes returned by `POST /user/create`, `GET /user/:id` (public) and `GET /user` | [user.controller.ts](../wingsprint-backend/src/user/user.controller.ts), [user.service.ts](../wingsprint-backend/src/user/user.service.ts) |
| S3 | **Critical** | JWT signing secret hardcoded in two files (anyone with repo access can forge tokens) | [auth.service.ts:68](../wingsprint-backend/src/auth/auth.service.ts:68), [auth.guard.ts:25](../wingsprint-backend/src/auth/auth.guard.ts:25) |
| S4 | **High** | Database username/password hardcoded | [app.module.ts:13-23](../wingsprint-backend/src/app.module.ts:13) |
| S5 | **High** | Google Maps API key hardcoded in frontend source — must be **rotated** and restricted by HTTP referrer | [hotel-details.component.ts:198](../booking-app/src/pages/hotel-details/hotel-details.component.ts:198) |
| S6 | **High** | Unauthenticated destructive/admin endpoints: `DELETE /user/:id`, `DELETE /hotel/:id`, `DELETE /airports/:id`, and every create/update/bulk/seed route | all controllers |
| S7 | **High** | IDOR: bookings and favourites can be read and written for any `userId` | [hotel.controller.ts:81-109](../wingsprint-backend/src/hotel/hotel.controller.ts:81) |
| S8 | **High** | No global `ValidationPipe` → every DTO decorator is ignored and arbitrary fields reach `repo.create({...dto})` (mass assignment) | [main.ts](../wingsprint-backend/src/main.ts) |
| S9 | Medium | Booking marked `confirmed` without payment; negative totals possible | [hotel.service.ts:189-211](../wingsprint-backend/src/hotel/hotel.service.ts:189) |
| S10 | Medium | `synchronize: true` + `logging: true` (every SQL statement and its parameters logged) | app.module.ts |
| S11 | Medium | CORS open to all origins; no Helmet; no rate limiting on login/register | main.ts |
| S12 | Medium | JWT in `localStorage` (can be stolen through XSS); expiry not checked client-side; no refresh/revocation | auth.service.ts (FE) |
| S13 | Low | Seed endpoints are public `GET`s that change state | controllers |
| S14 | Low | `console.log(this.user)` in the browser logs the login form, **including the password** | [login.component.ts](../booking-app/src/pages/login/login.component.ts) `handleLogin` |

Action required regardless of the roadmap: **treat the JWT secret, DB password and Maps key as compromised** if this code was ever pushed or shared, and rotate them when moving to env-based config.

---

## 8. Technical debt and UX inconsistencies

- Duplicate type definitions: three different `Flight` interfaces on the frontend (`components/models/Flight.ts`, `flight-card.component.ts`, `search-results.component.ts`) with contradictory field types (`aircraft: number`, `airlineLogo: number`).
- Duplicated helpers: `formatTime`, `calculateDuration`, `getRatingText`, `getStarArray` and `getDefaultCheckIn/Out` are copy-pasted across 4–5 components; tax (12%) and service fee (5%) are computed separately on client and server.
- Flight search returns two incompatible response shapes depending on the data path.
- Hardcoded API base URLs; no `environment.ts`.
- `alert()` used for validation and confirmation messages.
- `any` everywhere in page components (`flight: any`, `data: any`).
- Unused code: `LandingComponent`, `AirportService.searchFromMock`, `FlightService.getFlightPatterns/deactivatePattern/generateSchedulesFromPattern` (not exposed), `AppService.showLogin`.
- Component SCSS files of 6–10 kB each with no shared tokens → the production style budget fails.
- `npm run lint` uses `--fix`, so running lint rewrites files (not CI-safe).
- Seed data hotlinks images from Unsplash (fine for a demo; needs attribution and caching for production).

## 9. Build and testing status (actual results, 2026-12-05, Node 24.1.0)

| Check | Command | Result |
|---|---|---|
| Backend typecheck | `npx tsc --noEmit` | ❌ 1 error — `test/app.e2e-spec.ts:20` (`import * as request` is not callable). `src/` is clean. |
| Backend build | `npx nest build` | ✅ succeeds (the Nest CLI rewrites the `src/...` absolute imports to relative paths in `dist/`) |
| Backend lint | `npx eslint "{src,apps,libs,test}/**/*.ts"` (no `--fix`) | ❌ 1,719 problems (1,712 errors, 7 warnings): 1,677 Prettier formatting, 16 `no-unsafe-member-access`, 10 `no-unused-vars`, 6 `no-unsafe-argument`, others |
| Backend unit tests | `npx jest` | ❌ **8 of 9 suites fail** (the one passing test is `AppController`). 5 fail on missing repository mocks; 3 fail to load because Jest can't resolve `src/...` imports (no `moduleNameMapper`) |
| Backend e2e | `npm run test:e2e` | Not run — it needs a live Postgres with the hardcoded credentials, and `synchronize: true` would change that schema |
| Frontend production build | `npx ng build` | ❌ **fails**: 5 component stylesheets exceed the 8 kB error budget (hotel-details 9.67 kB, hotel-search-results 9.41 kB, flight-booking 8.88 kB, hotel-booking 8.27 kB, search-results 8.04 kB); plus 8 budget warnings |
| Frontend dev build | `npx ng build --configuration development` | ✅ succeeds — initial bundle 2.32 MB (unoptimised) |
| Frontend tests | `npx ng test --watch=false --browsers=ChromeHeadless` | ❌ **suite cannot compile**: `signup.component.spec.ts` imports `SignupComponent`, but the class is `SignUpComponent` |
| Frontend lint | — | Not configured (no `lint` target in `angular.json`) |
| Runtime / end-to-end journeys | — | **Not verified.** The API only connects to a hardcoded local database with `synchronize: true`, so starting it could change that database's schema. Runtime checks are deferred until Milestone 0 adds env config and a disposable dev DB. Findings marked "static analysis" above need runtime confirmation. |

Test coverage: effectively **0%** of business logic. All existing specs are scaffold "should be defined/create" tests.

## 10. Existing integrations

| Integration | Status |
|---|---|
| PostgreSQL | Real (local only, hardcoded) |
| Google Maps Embed | Client-side iframe URL with a hardcoded key |
| Unsplash | Hotlinked images in hotel seed data |
| Google Fonts | Montserrat |
| Razorpay / any payment gateway | **None** |
| Flight inventory (Amadeus etc.) | **None** — all flight data is self-seeded demo data |
| Hotel inventory (TBO, TripJack etc.) | **None** — all hotel data is self-seeded demo data |
| Email / SMS / push | **None** |
| LLM / AI provider | **None** |
| Social login (Google/Facebook/Apple) | UI buttons only (`console.log`) |

External-API landscape (checked 2026-12-05):
- **Amadeus shut down its Self-Service APIs in July 2026.** Self-service keys are disabled and flight search now needs an Amadeus Enterprise contract, so Amadeus can no longer be the free default sandbox. (Secondary sources; confirm with Amadeus before relying on it.)
- **TBO and TripJack** are B2B suppliers that need a signed agent/distribution agreement before granting API access. Not available to a portfolio project without a business entity.
- ⇒ WingSprint should ship with a **clearly labelled "Demo inventory" provider** built on its existing flight/hotel catalogue, behind a provider-adapter interface, so a licensed provider can be plugged in later.

## 11. What to keep, refactor, complete, build, postpone

| Keep (works, good foundation) | Refactor | Complete | Build from scratch | Postpone |
|---|---|---|---|---|
| Angular 19 standalone + signals; NestJS 11; PostgreSQL + TypeORM | Auth (env secrets, `@nestjs/jwt`, roles, HTTP interceptor) | Flight search (dated offers, round-trip, passengers, cabin, server-side filters/sort) | Unified bookings + passengers + state machine | Live GDS/consolidator inventory |
| Flight inventory model (template → pattern → schedule → class) | Airport entity duplication; flight search response shape | Hotel search (fix raw SQL, cancellation policy, availability by date) | Payments (Razorpay orders, verification, webhooks, refunds) | Multi-currency, i18n |
| Hotel/rooms/amenities/reviews model and seed | Favourites → DB-backed wishlists | Hotel details (date-aware availability) | Wishlists + compare | Native mobile app |
| bcrypt hashing, duplicate-email check | Frontend service layer, typed models, shared utils | Login UX (inline errors) | Trip planner + itinerary + budget | Real-time group collaboration |
| Airport autocomplete UX (debounce + switchMap) | SCSS → design tokens + shared components | Favourites page | Discovery (destinations) | Price-alert background jobs (P2) |
| Signup form validation | Config → `@nestjs/config` + migrations | Navbar routes (account, bookings) | Admin dashboard + audit log | Reviews written by verified guests |
| Server-side hotel price calculation | Test setup (mocks, path mapping) | Loading/empty/error states | AI assistant (optional) | |

## 12. Major risks

1. **Security exposure** (S1–S8) — must be fixed before any public demo or deployment.
2. **Uncommitted backend** — no git history at all; one disk failure loses it. Commit first (needs your go-ahead).
3. **No real inventory access** — Amadeus Self-Service is gone and B2B suppliers need contracts. Mitigation: a demo provider labelled honestly in the UI.
4. **Schema drift** — `synchronize: true` with no migrations; moving to migrations needs a baseline taken from the current schema.
5. **User-id type mismatch** (int vs uuid) — will surface as soon as favourites/bookings are tied to real users; the fix needs a careful, non-destructive migration.
6. **Scope** — the brief covers about 10 product modules. Without strict milestones the project risks many half-finished features. The roadmap puts a secure end-to-end path (search → save → book → pay) ahead of breadth.
