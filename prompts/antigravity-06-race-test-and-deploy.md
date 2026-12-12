### User

Complete these 3 exact tasks for deployment and test hardening:

1. **Add Concurrent Overbooking Test (`backend/tests/eventsAndBookings.test.ts`):**
  - Inspect the existing user token variable names in `backend/tests/eventsAndBookings.test.ts`.
  - Add an `it("prevents overselling when two users concurrently book the last remaining seats", ...)` test that creates an event with `totalSeats: 3`, runs two concurrent `POST /api/events/:id/book` requests for `2` tickets each via `Promise.all`, asserts statuses sort to `[201, 400]`, and asserts `seatsAvailable === 1` in PostgreSQL.
  - Run `npm test` in `backend/` (confirm 22/22 pass), then run `npm run seed` to re-seed the dev database.

2. **Prepare Backend & Frontend for Render + Vercel Deployment:**
  - Inspect `backend/package.json` and `backend/tsconfig.json` and ensure `npm run build` compiles cleanly to `dist/` and `npm start` runs the compiled server without errors; also ensure CORS in `backend/src/app.ts` allows `process.env.FRONTEND_URL` (or `*`).
  - Create `frontend/vercel.json` with SPA rewrite rules (`{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }`) and verify `npm run build` succeeds in `frontend/`.
  - Create `backend/.env.example` (`PORT=5000`, `DATABASE_URL=`, `JWT_SECRET=`, `FRONTEND_URL=`) and `frontend/.env.example` (`VITE_API_URL=http://localhost:5000/api`).

3. **Commit Changes:**
  - Commit the test and deployment prep changes with a clear conventional commit message ending with two blank lines and `Co-authored-by: Antigravity <antigravity@users.noreply.github.com>`.

### Assistant (Antigravity)

All 3 tasks are complete:

1. **Concurrent Overbooking Test (`backend/tests/eventsAndBookings.test.ts`):**
   - Added `it("prevents overselling when two users concurrently book the last remaining seats", ...)` using `userToken` and `otherUserToken` in `eventsAndBookings.test.ts`.
   - Ran `npm test` in `backend/`: 22/22 tests passed (`tests/eventsAndBookings.test.ts`: 10/10, `tests/auth.test.ts`: 12/12).
   - Ran `npm run seed` in `backend/`: dev database re-seeded successfully.

2. **Render + Vercel Deployment Prep:**
   - Added `"start": "node dist/src/index.js"` to `backend/package.json` and configured CORS in `backend/src/app.ts` to use `process.env.FRONTEND_URL || "*"`.
   - Verified `npm run build` and `npm start` in `backend/` (`Server listening on http://localhost:5000`).
   - Created `frontend/vercel.json` with SPA rewrite rules and verified `npm run build` in `frontend/`.
   - Created `backend/.env.example` and `frontend/.env.example`.

3. **Committed Changes:**
   - Committed the 6 files on `main` (`37ea984`) with `Co-authored-by: Antigravity <antigravity@users.noreply.github.com>`.