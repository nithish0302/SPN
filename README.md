# SPN TEX Production ERP

React + Vite frontend, Express + MongoDB backend.

- `frontend/` — mobile-first React app (bottom nav on mobile, sidebar on desktop)
- `backend/` — Express API + MongoDB (Mongoose)

## Testing

- **Backend**: `cd backend && npm test` — Jest + Supertest against an isolated
  in-memory MongoDB (`mongodb-memory-server`), never the real database.
- **Frontend E2E (fast, isolated)**: `cd frontend && npm run test:e2e` —
  Playwright against a throwaway backend + in-memory database, started and
  torn down automatically.
- **Frontend E2E (live)**: `cd frontend && npm run test:e2e:live` — the same
  Playwright suite, but against your real `npm run dev` backend/frontend and
  a real MongoDB database. Requires one-time setup and enforces that the
  database is a test/staging one, never production — see
  [`frontend/tests/e2e-live/README.md`](frontend/tests/e2e-live/README.md)
  before using it.
