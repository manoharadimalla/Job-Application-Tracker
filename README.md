# JobTracker — Full-Stack Job Application Tracker

![CI](https://img.shields.io/github/actions/workflow/status/manoharadimalla/Job-Application-Tracker/ci.yml?label=CI)
![Coverage](https://img.shields.io/badge/coverage-jest--coverage-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)

A full-stack web application that helps job and internship seekers track applications on a drag-and-drop Kanban board, get scheduled email reminders, analyze resume conversion rates, and automatically update application statuses by reading recruiter emails through the Gmail API.

## Features

- **Authentication & Security**: Email + password registration/login (`bcryptjs`, JWT access tokens + rotating, revocable refresh tokens with reuse detection in `httpOnly` cookies), double-submit CSRF + `Origin` protection, Google OAuth 2.0 via Passport.js, Helmet, strict CORS, Zod validation, and auth rate limiting.
- **Kanban Board & List View**: Drag-and-drop cards across 6 stages (`Wishlist`, `Applied`, `Online Assessment`, `Interview`, `Offer`, `Rejected`) with optimistic UI updates, rollback on error, search/filter/sort, tags, and keyboard shortcut `N` to quick-add.
- **Job URL Autofill**: Paste a job posting URL (Greenhouse, Lever, LinkedIn, Ashby, Workday, or generic pages) to autofill company, role title, location, and source.
- **Status History & Activity Feed**: Every manual drag or Gmail-triggered transition writes an immutable `status_history` row with timestamp and source.
- **Gmail API Auto-Sync & Classifier**: Read-only Gmail integration (`gmail.readonly`) matches emails to your tracked companies, classifies them (`interview`, `assessment`, `offer`, `rejection`, `application_received`), auto-advances cards, and flags low-confidence matches for manual review.
- **Background Workers (BullMQ + Redis)**: Separate worker process running scheduled Gmail sync (every 10 minutes), due reminder checks (every minute with retries), and weekly summary emails.
- **Documents & Resume Version Tracking**: Upload resumes and cover letters with version labels, link them to applications, and compare callback rates in Analytics.
- **Analytics Dashboard**: Summary KPIs (response rate, avg days to first reply, offer rate), funnel conversion chart, weekly application pace, and resume version callback chart.
- **Dark Mode & Responsive Layout**: Full dark/light mode toggle and mobile-friendly navigation.

## Tech Stack & Architecture

- **Frontend**: React 18, TypeScript, Tailwind CSS, Vite, `@dnd-kit/core`, Recharts, Lucide Icons
- **Backend**: Node.js, Express, TypeScript, Prisma ORM, PostgreSQL, Zod, Pino
- **Workers & Queues**: BullMQ, Redis (ioredis), Nodemailer
- **Testing & CI**: Jest, ts-jest, Supertest, React Testing Library, GitHub Actions

```
Browser (React + Tailwind + dnd-kit)
   │  REST API (JSON + httpOnly JWT cookies)
   ▼
Express API Server (server/src/index.ts)
   ├── /api/auth, /api/me
   ├── /api/applications (+ autofill, status, documents)
   ├── /api/reminders
   ├── /api/documents
   ├── /api/gmail (connect, callback, sync, disconnect, events)
   ├── /api/analytics (summary, funnel, weekly, resume-performance)
   └── /api/notifications, /api/activity, /api/health
   │
   ├──► PostgreSQL (Prisma ORM)
   ├──► Redis (BullMQ queues)
   └──► Local Disk / Cloud Storage (resumes & cover letters)

BullMQ Worker Process (server/src/worker.ts)
   ├── Gmail Sync Job (every 10 minutes)
   ├── Reminder Delivery Job (every 1 minute, up to 3 retries)
   └── Weekly Summary Job (Mondays 09:00 UTC)
```

## How Gmail Integration Works (Privacy & Security)

1. **Minimal Scope**: Requests `https://www.googleapis.com/auth/gmail.readonly` only.
2. **Encrypted Tokens**: Refresh tokens are encrypted at rest using **AES-256-GCM** (`server/src/utils/crypto.ts`) before persisting to `gmail_connections`.
3. **Company Matching**: Incoming emails are matched against the user's tracked applications by sender domain and company name; **unrelated emails are discarded and never stored**.
4. **Snippets Only**: Only message metadata (`From`, `Subject`, `Date`) and Gmail's short `snippet` are stored—never full email bodies.
5. **Idempotent Processing**: `gmail_message_id` has a unique constraint in `email_events` to prevent duplicate processing.
6. **One-Click Revocation**: Clicking **Disconnect** in Settings revokes the token with Google and deletes the `gmail_connections` row immediately.

> **Note on Google App Verification**: During development/portfolio use, keep your Google Cloud OAuth consent screen in **Testing** mode and add test user emails (including your demo account) in Google Cloud Console.

## Setup Instructions

### 1. Prerequisites
- Node.js 20+
- PostgreSQL 16+ and Redis 7+ (or Docker Compose)

### 2. Environment Configuration
```bash
cp .env.example .env
# Generate cryptographically random secrets for JWT_ACCESS_SECRET, JWT_REFRESH_SECRET,
# OAUTH_STATE_SECRET, and TOKEN_ENCRYPTION_KEY:
openssl rand -hex 32 # use for each secret and for TOKEN_ENCRYPTION_KEY
```
> **Note**: In `NODE_ENV=production`, the server refuses to start if default/placeholder secrets are present or if secrets are reused across purposes.

### 3. Start PostgreSQL & Redis (Docker Compose)
```bash
docker compose up -d
```

### 4. Install Dependencies, Generate Prisma Client & Migrate
```bash
npm --prefix server install
npm --prefix client install
npm --prefix server run prisma:generate
npm --prefix server run prisma:migrate
npm --prefix server run prisma:seed
```
The seed script creates a demo user: `demo@jobtracker.dev` / `DemoPass123!` with 6 sample applications.

### 5. Run Locally
Open three terminals (or run API + Worker + Client):
```bash
npm run dev:server   # Express API on http://localhost:4000
npm run dev:worker   # BullMQ background worker
npm run dev:client   # Vite React UI on http://localhost:5173
```

## API Endpoints Overview

- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/google`, `GET /api/auth/google/callback`, `GET /api/me`, `PATCH /api/me`
- **Applications**: `GET /api/applications`, `POST /api/applications`, `GET /api/applications/:id`, `PATCH /api/applications/:id`, `PATCH /api/applications/:id/status`, `DELETE /api/applications/:id`, `POST /api/applications/autofill`
- **Reminders**: `GET /api/reminders`, `POST /api/applications/:id/reminders`, `PATCH /api/reminders/:id`, `DELETE /api/reminders/:id`
- **Documents**: `GET /api/documents`, `GET /api/documents/:id/file`, `POST /api/documents`, `DELETE /api/documents/:id`
- **Gmail**: `GET /api/gmail/connect`, `GET /api/gmail/callback`, `GET /api/gmail/status`, `POST /api/gmail/sync`, `DELETE /api/gmail/disconnect`, `GET /api/gmail/events`, `PATCH /api/gmail/events/:id/review`
- **Analytics**: `GET /api/analytics/summary`, `GET /api/analytics/funnel`, `GET /api/analytics/weekly`, `GET /api/analytics/resume-performance`
- **Notifications & Health**: `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `GET /api/activity`, `GET /api/health`

## Testing & Coverage

```bash
# Run all server unit & Supertest integration tests (including 33+ sample emails for classifier)
npm --prefix server test
npm --prefix server run test:coverage

# Run React Testing Library component & form tests
npm --prefix client test
npm --prefix client run test:coverage
```

## Security Decisions & Known Limitations

See [SECURITY.md](./SECURITY.md) and [docs/architecture.md](./docs/architecture.md) for full details.

- **SSRF Protection (Autofill)**: Outbound job-URL fetches resolve DNS (`dns.lookup(..., { all: true })`), block private/loopback/link-local/metadata IPv4 & IPv6 ranges, follow redirects manually (re-validating every hop up to 3 hops), and cap response bodies at 1 MB. *Residual risk*: a zero-TTL authoritative DNS server could still attempt a DNS-rebinding TOCTOU attack between validation and socket connect.
- **File Storage**: Uploaded resumes are verified by magic bytes, stored under random UUID filenames, and served via authenticated `GET /api/documents/:id/file` (never via static `/uploads`). For production deployments on hosts with ephemeral filesystems (e.g. Render), configure private Cloudinary or S3 signed URLs so uploads persist across redeploys.
- **Gmail OAuth App Verification**: Keep the Google Cloud OAuth consent screen in **Testing** mode and register test user emails (including the demo account) unless completing Google verification.
- **Free-Tier Cold Starts**: When deployed on free-tier hosting, the backend service may spin down when idle; the first request can take around 30 seconds while the server wakes up.

## Roadmap

- Browser extension for one-click job saving
- PWA offline caching
- S3 / Cloudinary signed-URL driver for production file persistence
