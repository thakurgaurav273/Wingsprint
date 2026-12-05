# WingSprint — Product Requirements Document

> Status: **Draft for approval** · Version 0.1 · 2026-12-05
> Related: [PROJECT_AUDIT.md](PROJECT_AUDIT.md) · [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) · [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md)

## 1. Product overview

**WingSprint — Discover. Plan. Save. Travel.**

WingSprint is a travel discovery, planning and booking web app for Indian travellers. It combines the familiar search-and-book flow of an online travel agency with a **wishlist-first planning experience**: users collect flights, stays and destinations into wishlists, compare them, turn them into a trip with a budget and a day-by-day itinerary, and book when ready.

## 2. Problem statement

Indian leisure travellers, especially couples and groups on a budget, compare many options across several sites before booking. Today they:
- keep options in screenshots, chats and browser tabs, which then get lost;
- can't see the total trip cost (flights + stay + activities) against a budget in one place;
- coordinate with co-travellers informally;
- get pushed straight to checkout by OTAs built around single transactions, not trip planning.

WingSprint fills the gap between "I'm thinking about a trip" and "I've booked it".

## 3. Target audience

- Primary (MVP): Indian residents aged 22–45 booking domestic and short-haul international leisure trips; individuals and couples; budget-conscious comparers.
- Secondary (post-MVP): friend and family groups planning together.
- Future: international users (multi-currency, i18n).

## 4. Personas

| Persona | Profile | Goals | Frustrations |
|---|---|---|---|
| **Priya, the planner** (29, Bengaluru, product designer) | Plans 3–4 trips a year with her partner | Compare options calmly, keep a shortlist, stay on budget | Losing track of options; surprise fees at checkout |
| **Rahul, the budget optimiser** (24, Pune, junior engineer) | Weekend trips with friends, very price-sensitive | Cheapest sensible option, clear price breakdown | Hidden charges, slow comparison |
| **The Mehta family organiser** (41, Ahmedabad) | Annual family holiday, 4–6 travellers | One place for everyone's details, itinerary and total cost | Re-entering traveller details, coordinating |
| **Ops admin** (internal) | Runs the platform | See bookings, payments and refunds; manage the catalogue | No visibility; manual reconciliation |

## 5. Objectives

1. Deliver a **secure, end-to-end, demonstrable** path: discover → search → save → plan → book → pay (test mode) → manage.
2. Make **wishlists and trip planning** the differentiator, persisted per user.
3. Be **honest about data**: every price and availability says where it came from (demo inventory vs. live provider; estimate vs. quote).
4. Reach **portfolio-grade engineering quality**: tests on critical paths, green builds, documented architecture, deployable.

## 6. Functional requirements

Priorities: **P0** = MVP, must have · **P1** = should have, right after MVP · **P2** = could have / later.

### 6.1 Account (Module H)
| ID | Requirement | P |
|---|---|---|
| ACC-1 | Register with name, email, mobile, password; unique email and username; server-side validation | P0 |
| ACC-2 | Login / logout; short-lived access token plus refresh; session expiry handled gracefully in the UI | P0 |
| ACC-3 | Public browsing (home, discover, search, details) without login; login required to save, plan or book | P0 |
| ACC-4 | Profile view/edit (name, mobile, avatar, home city/airport) | P1 |
| ACC-5 | Saved travellers (name, DOB, gender, nationality, optional passport) reused at checkout | P1 |
| ACC-6 | Preferences (cabin, budget band, interests) used for recommendations | P2 |
| ACC-7 | Change password; forgot/reset password by email | P1 |
| ACC-8 | Roles `USER` and `ADMIN`; admin operations unavailable to users | P0 |

### 6.2 Discovery (Module A)
| ID | Requirement | P |
|---|---|---|
| DIS-1 | Destinations catalogue (Indian + popular short-haul) with hero image, description, best season, typical budget | P1 |
| DIS-2 | Featured and trending destinations on the homepage, driven by data, not hardcoded markup | P1 |
| DIS-3 | Destination detail page: overview, nearest airports, sample stays, "start a trip here" | P1 |
| DIS-4 | Unified search suggestions (cities, airports, destinations) | P1 |
| DIS-5 | Recently viewed destinations/hotels/flights (per user; local for guests) | P2 |

### 6.3 Flight search (Module B)
| ID | Requirement | P |
|---|---|---|
| FLT-1 | Origin/destination airport autocomplete (IATA code, city, name) | P0 |
| FLT-2 | One-way and round-trip; departure/return dates | P0 |
| FLT-3 | Passengers (adults, children, infants) and cabin class | P0 |
| FLT-4 | Results are **dated offers** (specific departure date/time, price per cabin, seats left) | P0 |
| FLT-5 | Filters: airline, price range, departure/arrival time bands, stops, duration | P0 |
| FLT-6 | Sort by price, duration, departure time | P0 |
| FLT-7 | Search state in the URL (shareable, survives refresh) | P0 |
| FLT-8 | Flight details: segments, aircraft, fare breakdown, baggage allowance, fare rules (refundability) | P0 |
| FLT-9 | Every result labelled with its provider ("Demo inventory" until a live provider exists) | P0 |
| FLT-10 | Multi-city | P2 |

### 6.4 Accommodation search (Module C)
| ID | Requirement | P |
|---|---|---|
| HTL-1 | Search by city/destination, check-in/out, rooms and guests | P0 |
| HTL-2 | Listing with photo, stars, rating, lowest nightly price for the dates | P0 |
| HTL-3 | Filters: price, star rating, guest rating, amenities, free cancellation | P0 |
| HTL-4 | Sort: recommended, price low/high, rating | P0 |
| HTL-5 | Property details: gallery, description, amenities, map, reviews | P0 |
| HTL-6 | Room selection with capacity, beds, price for the stay, **cancellation policy**, availability for the dates | P0 |
| HTL-7 | Property-type filter (hotel/resort/homestay) | P1 |

### 6.5 Wishlists & favourites (Module D) — differentiator
| ID | Requirement | P |
|---|---|---|
| WSH-1 | One-tap save (heart) of flight offers, hotels and destinations, persisted server-side | P0 |
| WSH-2 | A default "Saved" wishlist plus user-created named wishlists | P0 |
| WSH-3 | Move/copy items between wishlists; remove items; add a note to an item | P0 |
| WSH-4 | Saved items keep a **price snapshot** and show "price when saved vs. now" where available | P1 |
| WSH-5 | Compare up to 4 saved items of the same type side by side | P1 |
| WSH-6 | Convert a wishlist (or selected items) into a trip | P1 |
| WSH-7 | Guest favourites in `localStorage` merged into the account on login | P1 |
| WSH-8 | Share a wishlist by read-only link | P2 |

### 6.6 Trip planner (Module E)
| ID | Requirement | P |
|---|---|---|
| TRP-1 | Create a trip: name, destination(s), dates, budget (INR), cover image | P1 |
| TRP-2 | Add travellers (from saved travellers, or invite members by email) | P1 |
| TRP-3 | Attach flights and stays (from search, a wishlist or existing bookings) | P1 |
| TRP-4 | Day-by-day itinerary: activities, notes, times, places, estimated cost | P1 |
| TRP-5 | Budget tracker: estimated vs. booked vs. budget, by category | P1 |
| TRP-6 | Trip progress checklist (flights booked, stay booked, itinerary filled…) | P1 |
| TRP-7 | Members with roles (owner, editor, viewer) | P2 |

### 6.7 Booking management (Module F)
| ID | Requirement | P |
|---|---|---|
| BKG-1 | Review step: re-price and re-check availability on the server before payment | P0 |
| BKG-2 | Passenger/guest details with validation; pick from saved travellers | P0 |
| BKG-3 | Lifecycle: `DRAFT → PENDING → CONFIRMED` / `FAILED` / `CANCELLED` → `REFUND_PENDING` → `REFUNDED` | P0 |
| BKG-4 | Inventory held for a limited time while payment is pending (15 min), released on expiry/failure | P0 |
| BKG-5 | Confirmation **only after server-side payment verification** | P0 |
| BKG-6 | Booking history and a booking detail page with a booking reference | P0 |
| BKG-7 | Cancellation request following the fare/room policy; refund amount computed by policy | P1 |
| BKG-8 | Idempotent create/confirm (safe on retry and double-click) | P0 |
| BKG-9 | Downloadable/printable confirmation | P2 |

### 6.8 Payments (Module G)
| ID | Requirement | P |
|---|---|---|
| PAY-1 | Razorpay order created server-side for the booking amount (paise, INR) | P0 |
| PAY-2 | Razorpay Checkout on the client; **signature verified on the server** | P0 |
| PAY-3 | Webhook (`payment.captured`, `payment.failed`, `refund.processed`) with signature verification and idempotent processing | P0 |
| PAY-4 | Payment states recorded; failed payments retryable within the hold window | P0 |
| PAY-5 | Refunds via the Razorpay API, tracked to completion | P1 |
| PAY-6 | Payment history per user | P1 |
| PAY-7 | Never store card data; test mode clearly indicated in the UI | P0 |

### 6.9 Admin (Module I)
| ID | Requirement | P |
|---|---|---|
| ADM-1 | Role-protected admin area | P1 |
| ADM-2 | Dashboard: bookings, revenue (test), conversion, payment failures | P1 |
| ADM-3 | Users list (read, disable) | P1 |
| ADM-4 | Bookings and payments list/detail; manual refund trigger | P1 |
| ADM-5 | Catalogue management: destinations, hotels/rooms, flights/schedules | P1 |
| ADM-6 | Audit log of admin and payment-critical actions | P1 |

### 6.10 AI travel assistant (Phase 3) — optional enhancement
| ID | Requirement | P |
|---|---|---|
| AI-1 | Natural-language trip brief → destination suggestions with reasons | P2 |
| AI-2 | Itinerary draft for N days, **editable**, saved into the trip planner | P2 |
| AI-3 | Budget breakdown that uses real catalogue prices where available and marks everything else "estimate" | P2 |
| AI-4 | Never claims availability; prices link to live search results | P2 |
| AI-5 | Server-side key; per-user rate and token limits; graceful fallback when disabled | P2 |

### 6.11 Notifications
| ID | Requirement | P |
|---|---|---|
| NTF-1 | In-app notifications: booking confirmed/failed, refund processed | P1 |
| NTF-2 | Transactional email for the same events (provider configurable, log-only in dev) | P1 |
| NTF-3 | Price alerts on saved items | P2 |

## 7. Non-functional requirements

| Area | Requirement |
|---|---|
| Security | OWASP Top-10 basics: validated input everywhere, parameterised queries, secrets only in env, RBAC, rate-limited auth, Helmet headers, CORS allow-list, no PII in logs |
| Payments | Server-side verification only; webhook signature check; idempotency keys; amounts computed server-side in integer paise |
| Data integrity | FK and unique constraints; transactions for inventory + booking; migrations (no `synchronize` outside local dev) |
| Performance | Search API p95 < 500 ms on the demo dataset; initial JS bundle within the Angular budget (500 kB warning / 1 MB error); lazy-loaded feature routes |
| Accessibility | WCAG 2.2 AA target: keyboard navigation, focus states, labelled controls, alt text, contrast ≥ 4.5:1 |
| Responsiveness | 360 px → 1440 px+; touch targets ≥ 44 px |
| Reliability | Graceful degradation when optional services (AI, maps, email) aren't configured |
| Observability | Structured JSON logs with request ids; health endpoint; error-tracking hook |
| Honesty | Demo data and estimates labelled in the UI; no fabricated metrics in docs |
| Locale | INR formatting (`₹1,23,456`); Asia/Kolkata display default; flight times shown in airport-local time |
| Maintainability | TypeScript strict on both sides; lint + format in CI; ≥ 70% line coverage on the auth/booking/payment services |

## 8. Key user journeys

```mermaid
journey
  title Priya plans a Goa long weekend
  section Discover
    Browses trending destinations: 4: Priya
    Opens Goa destination page: 4: Priya
  section Compare
    Searches BLR to GOI flights, filters non-stop: 4: Priya
    Saves two flight offers to "Goa Oct": 5: Priya
    Searches stays, saves three hotels: 5: Priya
    Compares hotels side by side: 4: Priya
  section Plan
    Converts wishlist into a trip with a 40k budget: 5: Priya
    Adds partner as traveller, drafts itinerary: 4: Priya
  section Book
    Books flight with Razorpay test payment: 4: Priya
    Sees confirmed booking in My Trips: 5: Priya
```

Core journeys (each gets an end-to-end test):
1. **Guest search → login → save → wishlist** (flight and hotel).
2. **Search → details → review → travellers → pay → confirmed** (flight and hotel), including **payment failure → retry** and **hold expiry**.
3. **Wishlist → trip → itinerary → budget**.
4. **Booking → cancel → refund pending → refunded**.
5. **Admin: view booking → issue refund → audit-log entry**.

## 9. Feature priorities and MVP scope

**MVP (P0)** = roadmap milestones M0–M5:
- Security and quality foundation (env config, validation, RBAC, migrations, green builds/tests).
- Flight and hotel search with filters/sort, details, a demo-inventory provider (labelled), INR.
- DB-backed favourites with multiple wishlists.
- Unified booking lifecycle with inventory holds and idempotency.
- Razorpay test-mode payments with server verification and webhooks.
- My Bookings (list + detail).

**Release 2 (P1)**: trip planner, discovery, profile and saved travellers, cancellations and refunds, admin dashboard, notifications, compare, design-system completion.

**Release 3 (P2)**: AI assistant, price alerts, sharing, multi-city, group roles, recently viewed.

**Out of scope for now**: live GDS/consolidator inventory (needs commercial contracts), native apps, loyalty programme, visa services, multi-currency checkout.

## 10. Future roadmap

- Plug in a licensed flight provider (Amadeus Enterprise, or an Indian consolidator through a partnership) via the provider adapter.
- Plug in a hotel supplier (TBO / TripJack) after an agent agreement.
- Group trips with shared budgets and split costs.
- Price-drop alerts and fare calendars.
- PWA and offline itinerary, then native apps.
- International expansion: multi-currency, i18n, other payment gateways.

## 11. Success metrics

Portfolio phase (measurable locally or in staging — **report only measured values**):
- All P0 journeys pass automated end-to-end tests.
- 0 critical/high findings in a repeat security review.
- Green CI: typecheck, lint, unit, integration and build on both apps.
- Lighthouse (mobile) performance and accessibility scores, **measured and reported as-is**.

Product metrics (if launched; to be instrumented):
- Search → save rate; save → trip conversion; trip → booking conversion.
- Payment success rate; refund turnaround time.
- Wishlists per active user; return visits within 7 days.
