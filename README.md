# BoxOffice: Event Ticket Booking & Venue Ledger Platform

BoxOffice is a full-stack event ticketing and venue management application engineered with strict Test-Driven Development (TDD). It enforces role-based access control (`USER` and `ADMIN`), supports multi-criteria event discovery, guarantees race-condition-free seat reservations and cancellations via atomic Prisma database transactions, and delivers an **Editorial Playbill & Ledger** React interface styled in a high-contrast Obsidian & Champagne Gold theme.

---

# Live Deployment

- **Frontend (Vercel):** [https://boxoffice-ticketing.vercel.app](https://boxoffice-ticketing.vercel.app)
- **Backend API (Render):** [https://boxoffice-ticketing.onrender.com](https://boxoffice-ticketing.onrender.com)
- **Database (Neon):** Serverless PostgreSQL

> **Note:** The backend runs on Render's free tier and spins down after 15 minutes of inactivity. The first request after an idle period may take ~30–50 seconds while the container wakes up.

---

# Architecture Overview

BoxOffice uses a layered, contract-driven architecture (`Routes → Middleware → Controllers → Services → Prisma/PostgreSQL`) designed for transactional consistency, strict payload validation, and zero overselling:

```text
┌──────────────────────┐      Bearer JWT       ┌───────────────────────────────┐
│   React + Vite UI    │ ────────────────────▶ │     Express REST API (TS)     │
│  (Playbill & Ledger) │ ◀──────────────────── │  Zod Validation + RBAC Guards │
└──────────────────────┘   JSON / 401 Sync     └───────────────┬───────────────┘
                                                               │
                                               prisma.$transaction (Atomic)
                                                               │
                                               ┌───────────────▼───────────────┐
                                               │   PostgreSQL (Neon Serverless) │
                                               │    User  │  Event  │  Booking │
                                               └───────────────────────────────┘
```

## Security & Session Integrity

- **Password Hashing & Token Signing:** User credentials are salted and hashed with `bcryptjs` (10 rounds) before persistence, and authenticated sessions are issued signed JWT access tokens (`jsonwebtoken`).
- **Database-Backed Session Verification:** The `authenticate` middleware verifies both the cryptographic JWT signature and active user existence in PostgreSQL (`prisma.user.findUnique`), immediately rejecting stale tokens (`401 Unauthorized`) if an account was removed or the database was reset.
- **Role-Based Access Control (RBAC):** Fine-grained `requireRole` / `requireAdmin` middleware restricts event creation, updates, deletion, and seat capacity increases exclusively to `ADMIN` accounts (`403 Forbidden` for standard `USER` accounts).
- **Input & Schema Hardening:** Every request body and query parameter is validated through strict Zod schemas before reaching business logic, while Axios response interceptors synchronize client session state on `401` responses.

## Concurrency & Transactional Consistency

- **Atomic Seat Reservation (`POST /api/events/:id/book`):** Executes inside `prisma.$transaction` using a conditional `updateMany` (`where: { id: eventId, seatsAvailable: { gte: tickets } }`) to prevent overselling under concurrent booking requests.
- **Atomic Cancellation & Inventory Restoration (`POST /api/bookings/:id/cancel`):** Verifies ownership, booking status, and event start time inside `prisma.$transaction` before marking the pass `CANCELLED` and incrementing `seatsAvailable`.
- **Idempotent Seed Pipeline (`prisma/seed.ts`):** Uses `upsert` operations for demo accounts and upcoming catalog events so development environments can be safely re-seeded without duplicate key errors.

---

# Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons |
| **HTTP Client** | Axios (with Request Auth & `401` Session Sync Interceptors) |
| **Backend** | Node.js, Express, TypeScript (ES Modules) |
| **Validation & Auth** | Zod, `jsonwebtoken` (JWT), `bcryptjs` |
| **Database & ORM** | PostgreSQL (Neon Serverless) + Prisma ORM v7 |
| **Testing** | Vitest, Supertest |

---

# Project Structure

```text
event-ticket-kata/
├── backend/
│   ├── prisma/
│   │   ├── migrations/              # Versioned PostgreSQL schema migrations
│   │   ├── schema.prisma            # User, Event, and Booking data models
│   │   └── seed.ts                  # Idempotent demo users & upcoming events
│   ├── src/
│   │   ├── controllers/             # HTTP request/response handlers
│   │   ├── errors/                  # Custom AppError hierarchy (400/401/403/404/409)
│   │   ├── lib/                     # Prisma client singleton & JWT helpers
│   │   ├── middleware/              # authenticate, requireRole, centralized error handler
│   │   ├── routes/                  # Express route definitions (/auth, /events, /bookings)
│   │   ├── services/                # Core domain logic & atomic Prisma transactions
│   │   ├── app.ts                   # Express app configuration
│   │   └── index.ts                 # Server entrypoint
│   ├── tests/
│   │   ├── auth.test.ts             # Registration, login, JWT & RBAC integration tests
│   │   ├── eventsAndBookings.test.ts# Event CRUD, search, booking & cancellation tests
│   │   └── globalSetup.ts           # Automated test schema migration setup
│   ├── prisma7.config.ts
│   ├── vitest.config.ts
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/                     # Configured Axios client & error extractors
│   │   ├── components/              # Navbar, ProtectedRoute, layout components
│   │   ├── context/                 # AuthContext with /api/auth/me session hydration
│   │   ├── pages/                   # Login, Register, Events, MyBookings, AdminDashboard
│   │   └── types/                   # Shared frontend TypeScript contracts
│   ├── index.html
│   └── package.json
├── prompts/                         # Unedited AI assistant conversation logs
├── screenshots/                     # UI walkthrough captures
└── README.md
```

---

# Testing & Reliability

All authentication flows, RBAC guards, search filters, edge-case validations, and atomic booking/cancellation transactions are covered by end-to-end Supertest + Vitest integration tests against PostgreSQL.

```bash
cd backend
npm run typecheck
npm test
```

> **Note on Test Database Isolation:** The integration test suite cleans `Booking`, `Event`, and `User` records before and after test runs for deterministic isolation. If `backend/.env.test` shares your development database, run `npm run seed` afterward to restore demo accounts and events—or append `?schema=test` to `DATABASE_URL` in `backend/.env.test` to isolate test tables.

### Latest Vitest Execution Report

| Test Suite | File | Tests Passed | Status |
| :--- | :--- | :---: | :---: |
| Events & Bookings Integration | `tests/eventsAndBookings.test.ts` | 9 / 9 | Passed |
| Authentication & RBAC Integration | `tests/auth.test.ts` | 12 / 12 | Passed |
| **Total** | **2 Test Files** | **21 / 21** | **Passed** |

---

# Local Setup

## 1. Clone

```bash
git clone https://github.com/Crystlfly/boxoffice-ticketing.git
cd boxoffice-ticketing
```

## 2. Install Dependencies

**Backend**

```bash
cd backend
npm install
```

**Frontend**

```bash
cd frontend
npm install
```

---

# Configure Environment Variables

## 1. Backend (`backend/.env`)

Create a `.env` file inside `backend/`:

```env
PORT=5000
DATABASE_URL="postgresql://<user>:<password>@<host>/<database>?sslmode=verify-full"
JWT_SECRET="replace-with-a-strong-random-secret"
```

## 2. Test Environment (`backend/.env.test`)

Create `.env.test` inside `backend/` for running `npm test`:

```env
DATABASE_URL="postgresql://<user>:<password>@<host>/<database>?schema=test&sslmode=verify-full"
JWT_SECRET="test-jwt-secret"
```

## 3. Frontend (frontend/.env)

Create a `.env` file inside `frontend/`:

```env
VITE_API_URL=http://localhost:5000/api
```

---

# Database & Seed

Apply Prisma migrations and populate the demo users and upcoming event playbill:

```bash
cd backend
npx prisma migrate deploy
npm run seed
```

---

# Run the Application

## Start Backend

```bash
cd backend
npm run dev
```

## Start Frontend

```bash
cd frontend
npm run dev
```

Open:

```text
http://localhost:5173
```

---

# How to Test (Walkthrough)

## 1. Sign In (Quick Demo Access)

Visit `http://localhost:5173/login` and use either the one-click **Quick Demo Access** buttons or enter the seeded credentials manually:

- **Admin Account:** `admin@example.com` / `Admin@123`
- **Standard User Account:** `user@example.com` / `User@123`

## 2. Browse & Book Tickets (`USER` or `ADMIN`)

1. Open **Events** (`/events`) to browse the chronological **Season Playbill** and filter by keyword, genre, date window, or sort order.
2. Select any performance (e.g., *Midnight Jazz Quartet*) to open the **Event Details** booking drawer, select a ticket quantity, and click **Confirm Booking**.
3. Open **My Bookings** (`/bookings`) to inspect your digital venue pass (`BK-XXXX`), view the QR gate code, or test **Cancel** to verify atomic seat restoration.

## 3. Manage Events & Capacity (`ADMIN` Only)

1. Open **Admin** (`/admin`) while signed in as `Admin User`.
2. View real-time **Total Events**, **Active Bookings**, and **Gross Revenue** metrics.
3. Click **+ Create Event** to publish a new performance, **+Seats** to expand venue capacity, or the edit/delete actions to update existing listings.

---

# UI Walkthrough & Screenshots

## Login Page
<img src="./screenshots/login.png" width="850" alt="Login Manager" />

## Events Playbill & Booking Drawer
<img src="./screenshots/events-playbill.png" width="850" alt="Events Playbill and Booking Drawer" />

## My Bookings Ledger & Pass Inspector
<img src="./screenshots/my-bookings.png" width="850" alt="My Bookings Pass Ledger" />

## Digital Venue Pass
<img src="./screenshots/pass-inspector.png" width="420" alt="Digital Venue Pass Inspector" />

## Admin Event Management Ledger
<img src="./screenshots/admin-dashboard.png" width="850" alt="Admin Event Management Ledger" />

---

# API Endpoints Reference

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new `USER` (or explicit `ADMIN`) and issue a JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user credentials and return a JWT |
| `GET` | `/api/auth/me` | Authenticated | Return the active user profile (`401` if user/token is invalid) |
| `GET` | `/api/events` | Authenticated | List all upcoming events (`dateTime > now`) |
| `GET` | `/api/events/search` | Authenticated | Filter upcoming events by name, venue, category, date, or price |
| `POST` | `/api/events` | `ADMIN` | Create a new event (`409` on duplicate `eventCode`) |
| `PUT` | `/api/events/:id` | `ADMIN` | Update event metadata, pricing, or schedule |
| `DELETE` | `/api/events/:id` | `ADMIN` | Delete an event from the catalog |
| `POST` | `/api/events/:id/add-seats` | `ADMIN` | Increment `seatsAvailable` (and total capacity) for an event |
| `POST` | `/api/events/:id/book` | Authenticated | Atomically reserve tickets inside a Prisma transaction |
| `GET` | `/api/bookings/me` | Authenticated | Retrieve the logged-in user's booking history with event details |
| `POST` | `/api/bookings/:id/cancel` | Owner | Atomically cancel a booking and restore seats to the event |

---

# Features

- JWT Authentication & Role-Based Access Control (`USER` vs. `ADMIN`)
- Database-Verified Session Middleware & Automatic `401` Frontend Redirects
- Atomic Seat Reservation & Cancellation (`prisma.$transaction`) Preventing Overselling
- Multi-Parameter Event Search (Title, Venue, Genre, Date Range, Price Range)
- Admin Venue Ledger with Real-Time Revenue KPIs, Capacity Progress Bars & Inline Seat Scaling
- Digital Venue Pass Inspector with Booking Reference & QR Gate Preview
- One-Click Quick Demo Access on Login for Rapid Evaluator Testing
- End-to-End Integration Test Suite (21/21 Passing in Vitest + Supertest)

---

# Future Improvements

- **Seat-Map & Row Selection:** Extend event capacity from pooled seat counts to interactive venue seating charts with temporary seat-hold locks during checkout.
- **Cryptographic QR Pass Verification:** Generate signed HMAC-SHA256 QR payloads per booking reference (`BK-XXXX`) with an admin gate-scanner endpoint to validate and check in passes.
- **Cursor-Based Pagination & Caching:** Add cursor-based pagination on `/api/events` and `/api/bookings/me` alongside Redis caching for high-traffic event launches.
- **Email & Calendar Pass Delivery:** Dispatch automated booking confirmations with `.ics` calendar invites and downloadable PDF tickets upon checkout.

---

# My AI Usage

AI assistants (**Antigravity** and **Gemini**) were used throughout development following a Red-Green-Refactor workflow while keeping architectural decisions, security guarantees, and final verification under developer control:

- **Schema, TDD & Backend Engineering:** Used to scaffold the Prisma data models (`User`, `Event`, `Booking`), author Supertest + Vitest integration suites (`auth.test.ts` and `eventsAndBookings.test.ts`), implement layered controllers and services with atomic `prisma.$transaction` seat updates, and build idempotent database seeding (`prisma/seed.ts`).
- **Frontend Architecture & Session Resilience:** Used to design and implement the React + TypeScript + Tailwind CSS v4 **Editorial Playbill & Ledger** interface (`/events`, `/bookings`, `/admin`, `/login`, `/register`), add one-click Quick Demo Access buttons, wire Axios Bearer token injection and `401` auto-logout redirects, and harden `authenticate` middleware to verify user existence in PostgreSQL.
- **Debugging, Type Safety & Test Infrastructure:** Used to resolve strict TypeScript (`exactOptionalPropertyTypes`) diagnostics, align test fixtures with `totalSeats`, configure Prisma 7 and Vitest for Neon PostgreSQL execution (`vitest.config.ts`, `prisma7.config.ts`), and tune test timeouts (`20000ms`) for remote database latency.
- **Reflection on Workflow Impact:** AI accelerated boilerplate generation, Supertest integration test scaffolding, and Tailwind CSS layout iteration, freeing up time to verify business-rule edge cases such as atomic seat locking, stale JWT user validation, and strict TypeScript checks. Reviewing every generated query, migration, and test assertion remained essential to catch schema mismatches (`totalSeats`), remote Neon timeout tuning, and test-database cleanup behavior.
- **Raw Prompt & Session Logs:** Unedited conversation logs from these sessions are stored in the `prompts/` directory.
