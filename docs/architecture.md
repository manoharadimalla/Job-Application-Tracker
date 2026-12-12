# System Architecture

```mermaid
flowchart LR
  Browser["React 18 + Tailwind + dnd-kit (Vite)"] -->|REST API + httpOnly JWT + X-CSRF-Token| API["Express API Server (server/src/index.ts)"]
  API --> PG[("PostgreSQL (Prisma ORM)")]
  API --> Redis[("Redis (BullMQ Queues)")]
  API --> Storage["Private Document Storage (/api/documents/:id/file or S3/Cloudinary)"]
  API -->|DNS-validated HTTP fetch| JobPages["External Job Postings (Autofill)"]
  Worker["BullMQ Worker (server/src/worker.ts)"] --> PG
  Worker --> Redis
  Worker -->|gmail.readonly| Gmail["Gmail API"]
  Worker -->|Nodemailer| SMTP["SMTP / Email Alerts"]
```

## Components

- **Web Client (`client/`)**: Code-split React 18 SPA with lazy-loaded Analytics, Documents, Settings, and Detail routes, optimistic Kanban drag-and-drop updates, and Recharts analytics.
- **API Server (`server/src/index.ts`)**: Express server handling authentication (JWT access + rotating refresh tokens, Google OAuth), CSRF verification, CRUD APIs, SSRF-hardened job URL autofill, and authenticated resume downloads.
- **Background Worker (`server/src/worker.ts`)**: BullMQ worker executing periodic Gmail syncs, reminder deliveries, and weekly summary digests.
- **Reference**: See [project-blueprint.pdf](./project-blueprint.pdf) for the full initial project specification.
