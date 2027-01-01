# CampusFlow

REST API for campus operations: targeted notices, complaint tracking, resource booking, an opportunity hub and notifications. The web client is not built yet.

## Highlights
- JWT auth with per-device rotating refresh tokens, reuse detection and role-based access control
- Double booking prevented by a MongoDB partial unique index; unanswered requests expire
- Uploads checked by file content and served only to users allowed to see the record
- Background notifications and email with BullMQ
- Redis caching and rate limiting
- Jest and Supertest suite, GitHub Actions CI, k6 load test

## Stack
TypeScript, Node.js, Express, MongoDB, Redis, BullMQ, Zod, Pino, Docker, k6

## Architecture

```mermaid
flowchart LR
  Client --> API[Express API]
  API --> Mongo[(MongoDB)]
  API --> Redis[(Redis: cache, limits, queue)]
  Redis --> Worker[BullMQ worker]
  Worker --> Mongo
  Worker --> SMTP
```

## Run with Docker
Copy `.env.docker.example` to `.env`, set the two JWT secrets, then:

    docker compose up --build -d
    docker compose exec api node dist/scripts/seed.js

API: http://localhost:5000, docs: http://localhost:5000/api-docs

## Run locally
    cd server
    cp .env.example .env    # Windows: copy .env.example .env
    npm ci
    npm run seed
    npm run dev
    npm run worker          # second terminal, needs Redis

## Using the API

    curl -X POST http://localhost:5000/api/auth/login -H "Content-Type: application/json" \
      -d '{"email":"cse@test.com","password":"Test@1234"}'

Send the returned `accessToken` as `Authorization: Bearer <token>`, including for `/uploads` files.
`/api/auth/refresh` and `/api/auth/logout` also need `X-Requested-With: CampusFlow`.

## Tests
    npm test                # see server/TESTING.md

Load testing: see `server/load-tests/README.md`.
