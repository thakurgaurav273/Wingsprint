# WingSprint API

NestJS 11 + TypeORM + PostgreSQL backend for WingSprint (flights, hotels, favourites, bookings).
Project docs live in [`../docs`](../docs) — start with `PROJECT_STATUS.md`.

## Requirements

- Node.js 24
- PostgreSQL 16+ (Postgres.app, a local install, or `docker compose up -d` — see `docker-compose.yml`)

## Setup

```bash
npm ci
cp .env.example .env        # then fill in the values (see below)
createdb wingsprint_dev
npm run migration:run
npm run seed:demo           # optional: sample airports, flights and hotels
npm run start:dev           # http://localhost:3000/api/v1
```

### Environment variables

All variables are validated at startup (`src/config/env.validation.ts`); the app refuses to start if one is missing or invalid.

| Variable | Notes |
|---|---|
| `NODE_ENV` | `development`, `production` or `test` |
| `PORT` | default `3000` |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | PostgreSQL connection |
| `DB_SYNCHRONIZE` | keep `false`; the schema is managed by migrations (refused in production) |
| `DB_LOGGING`, `DB_MIGRATIONS_RUN` | optional |
| `JWT_SECRET` | at least 32 characters, e.g. `openssl rand -base64 48` |
| `JWT_EXPIRES_IN` | default `1h` |
| `CORS_ORIGINS` | comma-separated allow-list, default `http://localhost:4200` |
| `THROTTLE_LIMIT`, `AUTH_THROTTLE_LIMIT` | requests per minute (global / login + register) |

`ENV_FILE` selects a different env file, e.g. `ENV_FILE=.env.test`.
Never commit `.env`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run start:dev` | dev server with watch |
| `npm run typecheck` / `npm run lint` | static checks (`lint:fix` to auto-fix) |
| `npm test` | unit tests |
| `npm run test:e2e` | API tests against `wingsprint_test` (schema is wiped and re-migrated; refuses any DB not ending in `_test`) |
| `npm run build` | production build to `dist/` |
| `npm run migration:show` / `migration:run` / `migration:revert` | migrations |
| `npm run migration:generate -- src/database/migrations/<Name>` | generate a migration from entity changes — **review it**: TypeORM may emit drop/re-add for column type changes |
| `npm run seed:demo` | sample airports, flights and hotels (demo data, not real inventory) |
| `npm run seed:admin -- <email>` | promote an existing user to `ADMIN` |

## API conventions

- Base path `/api/v1`; health check `GET /api/v1/health`.
- Auth: `POST /auth/login` returns `{ user, accessToken, expiresIn }`; send `Authorization: Bearer <token>`.
- Routes are authenticated by default; public routes are marked `@Public()`, admin routes `@Roles(UserRole.ADMIN)`.
- Errors: `{ statusCode, error, code, message, details?, requestId }`; every response carries `X-Request-Id`.

Full reference: [`../docs/API_SPECIFICATION.md`](../docs/API_SPECIFICATION.md).
