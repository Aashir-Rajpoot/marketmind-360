# MarketMind 360 (core build)
Run: `npm install`, then `npm run dev`. Test: `npm test`. Build: `npm run build` (output in `dist/`, deployable to any static host). Try `sample-orders.csv`.

## Setup
1. Copy `.env.example` to `.env` and fill both values.
2. In Supabase SQL Editor run `001_core.sql`, then `002_grants.sql`.
3. Enable the Google provider; set Site URL to `http://localhost:5173`.

## Works
Google sign-in and sign-out, workspaces and stores (add, select, delete), saved order import, KPIs, forecast, RFM, three rules, CSV export, browser print to PDF. Re-importing the same order and product updates it.

## Tests
`npm test`. Database isolation: on a throwaway Postgres run `tests/rls-stub.sql`, both migrations, then `tests/rls.sql`.

Product analysis and Excel export are on the Products and Reports pages.

See `DEPLOYMENT.md` to publish and `CHECKLIST.md` for what is not built.
