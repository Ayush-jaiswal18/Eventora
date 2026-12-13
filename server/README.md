# Event Ticket Booking API

Express 5, TypeScript, PostgreSQL, Prisma 7, Zod, JWT, and bcrypt.

## Setup

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL`, a random `JWT_SECRET` of at least 32 bytes, and any local admin seed credentials. Never commit `.env`.
3. Generate the Prisma client and apply development migrations:

   ```powershell
   npm run db:generate
   npm run db:migrate
   ```

4. Start the API with `npm run dev`.

The Prisma client is generated into `src/generated/prisma` and is ignored by Git. Run `npm run db:generate` after installing dependencies and before building.

## Authentication

All responses use `{ "success": true, "data": ... }` on success and `{ "success": false, "error": ... }` on errors.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/v1/auth/signup` | Public | Create a USER account |
| POST | `/api/v1/auth/signin` | Public | Verify credentials and receive a one-hour Bearer token |
| GET | `/api/v1/auth/me` | Authenticated | Return the current safe user profile |

Signup accepts `name`, `email`, and `password`. Public signup rejects unknown properties such as `role`. Passwords must be at least eight characters and are stored as bcrypt hashes.

Send the signin token as `Authorization: Bearer <token>` on protected requests.

## Events

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/events` | Public | Search upcoming events |
| GET | `/api/v1/events/:id` | Public | Read one upcoming event |
| POST | `/api/v1/events` | ADMIN | Create an event |
| PATCH | `/api/v1/events/:id` | ADMIN | Update event details or available seats |
| DELETE | `/api/v1/events/:id` | ADMIN | Delete an event without bookings |

Event creation accepts `eventCode`, `name`, `venue`, `category`, `startsAt`, `endsAt`, `salesStartsAt`, `salesEndsAt`, `ticketPrice`, and `availableSeats`. All date fields are ISO-8601 timestamps with an offset and are stored as UTC instants. Ticket sales must start before they end, and sales must end before the event starts. The admin UI accepts the administrator's local date and time and converts them to UTC for the API. Prices are non-negative with at most two decimal places. Search parameters are `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`, `page`, and `limit` (maximum limit: 100). Results are ordered by start time.

Ticket sales are UPCOMING before `salesStartsAt`, OPEN from `salesStartsAt` through (but excluding) `salesEndsAt`, CLOSED at or after `salesEndsAt`, and SOLD OUT when no seats remain. The booking API independently enforces the active sales window and event start time.

## Bookings

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/v1/bookings` | Authenticated | Reserve tickets |
| GET | `/api/v1/bookings/my` | Authenticated | List the caller's bookings |
| PATCH | `/api/v1/bookings/:id/cancel` | Owner | Cancel before the event starts |

Booking creation accepts `eventId` and integer `quantity` (at least one), and only succeeds while ticket sales are open. Seat reservations use a conditional database update inside a transaction. A booking stores its per-ticket price and current total using decimal arithmetic. `PATCH /api/v1/bookings/:id/cancel` optionally accepts `{ "quantity": 1 }`; it returns only those seats, recalculates the remaining total from the stored per-ticket price, and marks the booking CANCELLED when no tickets remain. Omitting the cancellation body preserves the original behavior by canceling all remaining tickets. Only the owner can cancel, and cancellations close when the event starts.

## Development admin

The admin seed only runs when `NODE_ENV=development`. Set `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` of at least 16 characters (up to 72 UTF-8 bytes), then run:

```powershell
npm run db:seed:admin
```

The seed is idempotent for an existing ADMIN. It refuses to promote an existing USER, and no public endpoint can assign the ADMIN role. The password is hashed before storage. Do not use the development seed in production.

## Database and tests

`npm run db:validate` validates the Prisma schema. `npm run db:migrate` applies development migrations; production deployments should use `npm run db:migrate:deploy`. Run `npm run db:generate` after schema changes.

`npm test -- --runInBand` runs the Jest/Supertest suite against the PostgreSQL database configured by `DATABASE_URL`. Integration tests create uniquely named fixtures and remove them after each suite. Do not point test runs at a production database.

## Testing routes with Postman

1. Start PostgreSQL and configure `server/.env`. Generate the Prisma client and apply migrations:

   ```powershell
   npm run db:generate
   npm run db:migrate
   ```

2. Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `.env`, with a development-only password of at least 16 characters, then run:

   ```powershell
   npm run db:seed:admin
   npm run dev
   ```

3. Import `postman/Event Ticket Booking API.postman_collection.json` and `postman/Local.postman_environment.json` into Postman. Select the **Event Ticket Booking - Local** environment.
4. Set its `adminEmail` and `adminPassword` values to the same local seed credentials from `.env`. Keep real credentials out of exported or shared collection/environment files.
5. Run the collection in the Collection Runner in its listed order. It checks `/health`, signup/signin/`me`, event listing and admin CRUD, and booking/list/cancel. The run creates a unique test user and booking event; cancelled bookings remain in the database, so use a local test database.

The collection stores user/admin JWTs and generated event/booking IDs in the selected environment during the run.

Backend deployments are configured to run after successful CI checks.