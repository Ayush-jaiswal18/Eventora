# Eventora - Incubyte Event Ticket Booking System

Eventora is a full-stack event discovery and ticket-reservation application. Visitors can browse events, registered users can reserve and manage tickets, and administrators can manage event listings and capacity.

| Service | URL |
| --- | --- |
| Frontend | [eventora18.netlify.app](https://eventora18.netlify.app) |
| Backend API | [eventora-91fw.onrender.com](https://eventora-91fw.onrender.com) |
| API health check | [eventora-91fw.onrender.com/health](https://eventora-91fw.onrender.com/health) |

[![Eventora CI/CD](https://github.com/Ayush-jaiswal18/Eventora/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Ayush-jaiswal18/Eventora/actions/workflows/ci.yml)

## Features

### Visitors and users

- Browse, search, filter, and paginate public events; view event details, schedules, ticket prices, sale windows, and seat availability.
- Create an account and sign in. Public sign-up creates a `USER` account; client-supplied roles are not accepted.
- Reserve tickets while sales are open and seats are available.
- View personal bookings and cancel some or all remaining tickets before the event starts.

### Administrators

- Create, update, and delete eligible events.
- Set event details, date/time, ticket price, sales window, and seat capacity.
- Update capacity while preserving enough capacity for confirmed bookings.
- Admin accounts are created through a development-only seed command; there is no public admin sign-up flow.

Event reservations do not process payments or issue assigned seats.

## Technology

| Area | Stack |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS |
| UI and API | React Router, React Hook Form, Zod, Axios |
| Backend | Node.js, TypeScript, Express 5 |
| Persistence | PostgreSQL, Prisma 7, Prisma PostgreSQL driver adapter |
| Security and validation | JWT, bcrypt, Helmet, CORS, Zod |
| Quality checks | Jest, ts-jest, Supertest, Oxlint, TypeScript |
| CI/CD | GitHub Actions, an isolated PostgreSQL service, Netlify build hook |

Both `client/` and `server/` have committed `package-lock.json` files. Use `npm ci` for reproducible installs.

## Architecture

```mermaid
flowchart LR
    Visitor["Visitor / User / Admin"]
    Web["Netlify frontend<br/>React + Vite"]
    API["Render API<br/>Express + TypeScript"]
    Data["Prisma 7<br/>PostgreSQL adapter"]
    DB[("PostgreSQL")]

    Visitor --> Web
    Web -->|"HTTPS /api/v1"| API
    API --> Data --> DB
```

The browser application calls the versioned Express API. The API validates requests, applies authentication and role checks, and accesses PostgreSQL through Prisma.

## Repository layout

```text
client/
  src/
    api/                 Axios client and API error handling
    components/          Shared layout, forms, navigation, and event UI
    features/            Auth, bookings, events, and client-side types
    pages/               Sign-in/up, event discovery/details, bookings, admin
  public/                Static assets and hosting redirects
  package.json
  package-lock.json

server/
  prisma/
    schema.prisma        User, Event, Booking, roles, and booking status
    migrations/          Versioned PostgreSQL schema migrations
  src/
    config/              Prisma and JWT configuration
    middleware/          Authentication, roles, validation, and errors
    modules/             Auth, event, and booking routes/services/repositories
    scripts/             Development admin seed command
    *.test.ts            Jest and Supertest suites
  jest.config.cjs
  package.json
  package-lock.json

.github/workflows/ci.yml GitHub Actions checks and Netlify deployment trigger
prompts/chat.json        Exported GitHub Copilot conversation history
```

## Local setup

### Prerequisites

- Node.js 24 (the version used by the GitHub Actions workflow) and npm.
- PostgreSQL for backend development and integration tests.

### Backend

From the repository root, install dependencies and create a local environment file:

```powershell
Set-Location server
npm ci
Copy-Item .env.example .env
```

Set the backend variables in `server/.env`. Use a local development database and replace placeholders with your own local-only values:

```dotenv
NODE_ENV=development
PORT=3000
DATABASE_URL="postgresql://<USER>:<PASSWORD>@localhost:5432/eventora?schema=public"
JWT_SECRET="replace-with-a-private-random-secret-at-least-32-bytes-long"
ADMIN_NAME="Local Development Admin"
ADMIN_EMAIL="admin@example.test"
ADMIN_PASSWORD="replace-with-a-unique-password-of-at-least-16-characters"
```

Generate Prisma Client, apply development migrations, and start the API:

```powershell
npm run db:generate
npm run db:migrate
npm run dev
```

The API listens on port `3000` by default. Check `http://localhost:3000/health`.

To create a local admin after configuring the `ADMIN_*` values above:

```powershell
npm run db:seed:admin
```

The seed command runs only when `NODE_ENV=development`, requires a password between 16 and 72 UTF-8 bytes, is idempotent for an existing admin, and will not promote an existing user. Do not use the development seed command in production.

### Frontend

In another terminal:

```powershell
Set-Location client
npm ci
Copy-Item .env.example .env
```

Set the frontend API base URL in `client/.env`:

```dotenv
VITE_API_URL=http://localhost:3000/api/v1
```

Then start Vite:

```powershell
npm run dev
```

### Environment variables

| Variable | Component | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Backend | PostgreSQL connection string used by Prisma. Required for Prisma operations and backend tests. |
| `JWT_SECRET` | Backend | JWT signing secret; authentication requires at least 32 bytes. |
| `PORT` | Backend | HTTP port; defaults to `3000`. |
| `NODE_ENV` | Backend | Must be `development` to run the admin seed command. |
| `ADMIN_NAME` | Backend seed | Name for a development admin account. |
| `ADMIN_EMAIL` | Backend seed | Email for a development admin account. |
| `ADMIN_PASSWORD` | Backend seed | Development admin password; 16-72 UTF-8 bytes. |
| `VITE_API_URL` | Frontend | API base URL compiled into the client. Set it to the API's `/api/v1` base. |

Keep local `.env` files and all real credentials out of source control. The example values above are placeholders, not deployment credentials.

## Database migrations

The Prisma schema is in `server/prisma/schema.prisma`; ordered SQL migrations are in `server/prisma/migrations/`.

- For local development, use `npm run db:migrate` to apply migrations and create/update the development database.
- In CI or another pre-provisioned environment, use `npm run db:migrate:deploy` to apply committed migrations without creating a development migration.
- Generate the client with `npm run db:generate` after dependency installation or schema changes.
- Validate the Prisma schema with `npm run db:validate`.

Always use a disposable, isolated database for automated tests. Never point tests or CI at a production database.

## API

Base path: `/api/v1`. Protected endpoints use `Authorization: Bearer <JWT>`. Sign-in returns a one-hour JWT. Success responses normally use `{ "success": true, "data": ... }`; errors use `{ "success": false, "error": ... }`. The health route is outside the API base path.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Health response. |
| `POST` | `/auth/signup` | Public | Create a `USER` account with name, email, and password. |
| `POST` | `/auth/signin` | Public | Authenticate and return a JWT and safe user profile. |
| `GET` | `/auth/me` | Authenticated | Return the current user's safe profile. |
| `GET` | `/events` | Public | Search and list events with filters and pagination. |
| `GET` | `/events/:id` | Public | Return event details. |
| `POST` | `/events` | `ADMIN` | Create an event. |
| `PATCH` | `/events/:id` | `ADMIN` | Update event details or seat capacity. |
| `DELETE` | `/events/:id` | `ADMIN` | Delete an eligible event; past events are preserved. |
| `POST` | `/bookings` | Authenticated | Reserve tickets for an event. |
| `GET` | `/bookings/my` | Authenticated | List the signed-in user's bookings. |
| `PATCH` | `/bookings/:id/cancel` | Booking owner | Cancel some or all remaining tickets. |

### Event listing parameters

`GET /events` supports `search` (name, venue, or category), individual `name`, `venue`, and `category` filters, `startDate`, `endDate`, `minPrice`, `maxPrice`, `eventStatus`, `availability`, `page`, and `limit`. Event status is `ALL`, `UPCOMING` (default), `ONGOING`, or `PAST`; availability is `ALL`, `AVAILABLE`, or `SOLD_OUT`. Pagination defaults to page 1 and limit 20; the maximum limit is 100.

Event creation requires `eventCode`, `name`, `venue`, `category`, `startsAt`, `endsAt`, `salesStartsAt`, `salesEndsAt`, `ticketPrice`, and `availableSeats`. Dates must include a timezone offset; prices are non-negative with at most two decimal places. Event start must be in the future, event end after event start, and ticket sales must end before the event starts.

## Booking and seat rules

- A booking requires an authenticated user, a valid event ID, and a positive integer quantity.
- Booking is allowed only from `salesStartsAt` inclusive to `salesEndsAt` exclusive, before the event starts, and when enough seats remain.
- The server reserves inventory with a conditional database update inside a transaction. Competing requests cannot reserve the same remaining seats.
- Each booking stores the ticket price at purchase time and calculates totals from that stored price.
- Users can only list and cancel their own bookings. Cancellation is allowed before the event starts; the optional `quantity` must be a positive integer no greater than the remaining quantity. If omitted, all remaining tickets are cancelled.
- A cancellation returns the selected seats to event availability and updates the remaining total. When no tickets remain, the booking status becomes `CANCELLED`.
- Ticket sale status is shown as upcoming before sales open, open during the sales window, closed after sales end, or sold out when no seats remain.
- Payments, refunds, and assigned seats are not implemented.

## Testing and verification

The backend Jest suite includes database-independent API/middleware tests and PostgreSQL-backed integration tests. Integration tests use Prisma against the configured database, create fixtures, and clean them up. The client has no automated test script or frontend test files; its available checks are Oxlint and a TypeScript/Vite production build.

Run checks from each project directory:

```powershell
# client/
npm run lint
npm run build

# server/ (requires an isolated PostgreSQL database)
npm run db:generate
npm run build
npm run db:migrate:deploy
npm test -- --ci --runInBand
```

### Results observed in this workspace

- Frontend lint: **passed**.
- Frontend production build: **passed**.
- Backend Prisma Client generation and TypeScript build: **passed**.
- Database-independent Jest tests: **passed**.
- Full local Jest run: database-backed tests could not authenticate to the explicitly selected loopback test endpoint. This local database limitation is separate from the successful CI run below; no production database was used.
- GitHub Actions on `main`: **Frontend CI and Backend CI passed**. The initial successful workflow completed in **52 seconds**. Backend CI uses an isolated PostgreSQL service, applies migrations, and runs Jest.

### TDD evidence

The repository contains focused middleware/API tests and database-backed integration tests for authentication, admin seeding, events, and bookings. That establishes the test coverage present in the repository, but it does not establish that the implementation was developed test-first. No red-green-refactor history or test-first record is available here, so this README does not claim that TDD was followed. For future changes, a verifiable TDD loop is: add a focused failing test, confirm it fails for the expected reason, implement the smallest change, and rerun the focused and relevant broader suites.

## CI/CD

The GitHub Actions workflow in `.github/workflows/ci.yml` runs for pushes and pull requests targeting `main`:

1. **Frontend CI:** Node.js 24, `npm ci`, Oxlint, and a production build.
2. **Backend CI:** Node.js 24, `npm ci`, Prisma Client generation and TypeScript build, then migrations and Jest against an isolated PostgreSQL 16 service.
3. **Netlify deployment trigger:** on a push to `main`, after both CI jobs pass, the workflow invokes the configured Netlify build hook. The hook URL is supplied through a GitHub Actions secret and is intentionally not documented here.

The live API is hosted on Render. Render automatic deployment is configured with **After CI Checks Pass**, and the developer has confirmed a successful automatic deployment. The Render service settings are managed outside this repository.

Netlify continuous deployment has been verified through the GitHub Actions CD build hook: the production deployment was published and marked **Live**. The workflow invokes the configured hook only after both CI jobs pass on a push to `main`. The hook URL is supplied through a GitHub Actions secret and is intentionally not documented here.

```mermaid
flowchart TD
    Change["Push or pull request to main"] --> Actions["GitHub Actions"]
    Actions --> Frontend["Frontend CI<br/>Node 24 · npm ci · Oxlint · build"]
    Actions --> Backend["Backend CI<br/>Node 24 · npm ci · generate · build"]
    Backend --> TestDB[("Temporary PostgreSQL 16")]
    TestDB --> Migration["Apply committed migrations"]
    Migration --> Jest["Run Jest / Supertest"]
    Frontend --> Gate{"Both CI jobs pass?"}
    Jest --> Gate
    Gate -->|"After CI Checks Pass"| RenderDeploy["Render automatic deployment"]
    Gate -->|"Push to main"| NetlifyHook["GitHub Actions CD build hook"]
    RenderDeploy --> Render["Render API"]
    NetlifyHook --> Netlify["Netlify frontend"]
    Netlify --> Browser["Users"]
    Browser --> Render
    Render --> ProductionDB[("Production PostgreSQL<br/>configured outside this repository")]
```

Render's **After CI Checks Pass** setting and the Netlify build-hook deployment are configured separately; the Render service settings are not stored in this repository.

## My AI Usage

ChatGPT and GitHub Copilot assisted with project planning, architecture, implementation, debugging, testing guidance, deployment troubleshooting, CI/CD configuration, and documentation. AI-generated suggestions were reviewed against the available source, tests, package scripts, environment examples, and workflow. This account describes the assistance used on the project; it does not replace human review or claim that AI output was accepted without verification.

The exported GitHub Copilot conversation history is available at [`prompts/chat.json`](prompts/chat.json). This export does not imply that all AI conversation histories are included.
