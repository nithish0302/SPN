# Live E2E test mode

Two ways to run the Playwright suite in `frontend/tests/e2e/*.spec.js`:

| | `npm run test:e2e` | `npm run test:e2e:live` |
|---|---|---|
| Backend | in-process test app (supertest-style) + a throwaway `mongodb-memory-server` replica set, started/stopped automatically | your **real** `npm run dev` backend (nodemon + `src/app.js`) |
| Frontend | `vite` dev server, started/stopped automatically | your **real** `npm run dev` frontend |
| Database | in-memory, created fresh and destroyed every run — cannot ever touch real data | a real MongoDB database you point it at |
| Speed | fast (~1 min), fully isolated, safe to run anytime, no setup | slower, requires one-time setup, exercises the actual dev stack |
| Use for | day-to-day changes, CI | pre-release sanity check against a real Mongo connection / real CORS / real dev tooling behavior |

Both run the **same spec files**, so there's nothing to keep in sync — write a test once, it runs in both modes.

## ⚠️ Safety — this mode can write to a real database

`test:e2e:live` starts your actual dev backend, which the Playwright suite then
drives through real create/edit/void/payment/stock flows. Unlike `test:e2e`,
there is no in-memory sandbox here — whatever database `MONGO_URI` points at
is what gets written to.

**It must never point at the production database.** The runner
(`tests/e2e-live/run.cjs`) enforces this before doing anything else:

- refuses to start if `backend/.env.e2e-live` doesn't exist
- refuses to start if the database name in `MONGO_URI` doesn't contain
  `test`, `staging`, or `e2e`
- refuses to start if the database name is literally `spn-text` (the known
  production database name)
- refuses to start if `MONGO_URI` in `.env.e2e-live` is identical to the one
  in the real `backend/.env`

These checks catch the obvious mistakes (wrong file, copy-pasted URI) but are
not a substitute for actually using a separate database. Set one up before
running this.

## One-time setup

1. Copy the template and fill in a **test/staging** database:
   ```
   cp backend/.env.e2e-live.example backend/.env.e2e-live
   ```
2. Edit `backend/.env.e2e-live` — set `MONGO_URI` to a database whose name
   contains `test`, `staging`, or `e2e` (e.g. reuse your existing cluster but
   change only the database name in the path to `spn-text-e2e-test`), and set
   `JWT_SECRET` to any string.
3. `backend/.env.e2e-live` is gitignored — it never gets committed.

## Running it

```
cd frontend
npm run test:e2e:live
```

This will, in order:
1. Validate `backend/.env.e2e-live` per the safety checks above.
2. Upsert (never delete/overwrite unrelated data) the fixtures the spec files
   expect: an `e2eadmin` / `Password123!` admin login, a "Cotton" towel type,
   a "White" cone color, and an "E2E Test Customer". Safe to run repeatedly.
3. Start the real backend (`npm run dev` in `backend/`) against that database
   and wait for it to respond.
4. Start the real frontend (`npm run dev` in `frontend/`), wired to that
   backend via `VITE_API_URL`, and wait for it to respond.
5. Run the Playwright suite (`tests/e2e/*.spec.js`) against them, across the
   same three viewports (375/768/1440) as the isolated suite.
6. Shut down both servers (whole process tree, not just the top-level `npm`
   process) whether the tests passed, failed, or the run was interrupted.

Ports default to the same ones plain `npm run dev` would use (backend 5000,
frontend 5173) since the CORS allowlist in `backend/src/app.js` only permits
`localhost:5173`/`5174`. Override with `E2E_LIVE_BACKEND_PORT` /
`E2E_LIVE_FRONTEND_PORT` env vars if those are already in use.
