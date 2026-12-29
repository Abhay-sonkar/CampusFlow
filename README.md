# CampusFlow

REST API for campus operations: targeted notices, complaint tracking, resource booking, an opportunity hub and notifications. The web client is not built yet.

## Highlights
- JWT auth with rotating refresh tokens and role-based access control
- Double-booking prevented by a MongoDB partial unique index
- Background notifications and email with BullMQ
- Redis caching and rate limiting
- Jest and Supertest suite, GitHub Actions CI

## Stack
TypeScript, Node.js, Express, MongoDB, Redis, BullMQ, Zod, Pino, Docker, k6

## Run with Docker
Copy `.env.docker.example` to `.env`, set the two JWT secrets, then:

    docker compose up --build -d
    docker compose exec api node dist/scripts/seed.js

API: http://localhost:5000, docs: http://localhost:5000/api-docs (partial)

## Run locally
    cd server
    cp .env.example .env    # Windows: copy .env.example .env
    npm ci
    npm run dev
    npm run worker          # second terminal, needs Redis

## Tests
    npm test
Load testing: see `server/load-tests/README.md`.
