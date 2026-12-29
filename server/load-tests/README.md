# Load test (k6)

Measures the read endpoints under 50 concurrent users, then has 50 users request the same
booking slot at once (exactly one must succeed).

Install k6 (Windows): `winget install k6 --source winget`

1. Point `.env` at a **throwaway local database** (the test creates 200 notices and opportunities).
2. Add `RATE_LIMIT=off` and `LOG_LEVEL=warn` to `.env` (the first is ignored in production).
3. `npm run seed`, then `npm run build`
4. Terminal 1: `npm start` — terminal 2 (with Redis): `node dist/worker.js`
5. Terminal 3: `k6 run load-tests/api.js`

Run it three times and report the middle result, with the machine, database and settings used.
Options: `-e VUS=100 -e DURATION=1m -e BASE_URL=http://localhost:5000`.
To measure what Redis adds, run once with `REDIS_URL` set and once without.

With no think time, latency mostly reflects queueing at full load, so always quote it together
with the number of concurrent users.
