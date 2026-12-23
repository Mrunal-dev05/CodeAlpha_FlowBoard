# FLOWBOARD

**Where great teams find their flow.**  
*Plan with clarity. Collaborate with purpose. Deliver with intelligence.*

Flowboard is a portfolio/demo-ready, AI-powered collaborative project management application with workspaces, task views, comments, attachments, role-based access, realtime presence, and a calm nature-inspired design system (Light & Dark themes).

## Architecture Overview
- **Frontend (`apps/web`)**: Next.js App Router, React, TypeScript, Tailwind CSS, Lucide React, Socket.IO Client — deployed on **Vercel**.
- **Backend (`apps/api`)**: Dedicated Node.js + Express + Socket.IO API with graceful shutdown, optional Redis/BullMQ durable workers, and Google Gemini integration — deployed on **Render**. The zero-Redis demo profile runs automation inline.
- **Database (`packages/database`)**: Normalized 22-model PostgreSQL schema managed via Prisma ORM with composite multi-tenant indexes, soft deletes, and Optimistic Concurrency Control (`Task.version`).
- **Shared Core (`packages/shared`)**: Design tokens, 5-tier RBAC matrix, Zod schemas, fractional Kanban positioning, BFS dependency cycle detection, deterministic Risk Intelligence Engine, and analytics aggregators.

## Local Quick Start
```bash
# 1. Start PostgreSQL 16 and Redis 7
docker compose up -d

# 2. Install workspace dependencies
npm install

# 3. Configure environment
cp apps/api/.env.example apps/api/.env

# 4. Generate Prisma client, migrate, and seed demo workspace
npm run db:generate
npm run db:migrate
npm run db:seed

# 5. Start API (port 4000) and Web (port 3000)
npm run dev:api
npm run dev:web
```
Demo credentials (created by `db:seed`): `demo@flowboard.app` / `Flowboard2026!`.

## Documentation
- [Architecture](docs/ARCHITECTURE.md)
- [API & Socket.IO Reference](docs/API_DOCUMENTATION.md)
- [Security Architecture](docs/SECURITY.md)
- [Testing Strategy](docs/TESTING.md)
- [Free-tier Deployment Guide (Vercel + Render + Supabase)](docs/DEPLOYMENT.md)

## Free Demo Hosting Caveat
The free hosting profile is for portfolio demonstrations and light testing, not production uptime guarantees. Render Free services sleep when idle, Supabase Free projects may pause after inactivity, and the free profile has no durable Redis queue or automated database backups. See the deployment guide before inviting real users.
- [Changelog](CHANGELOG.md)
