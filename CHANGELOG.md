# Changelog

## [1.0.0] - 2026-12-12

### Added
- **Foundation**: Full-stack TypeScript monorepo structure (`client/` + `server/`), Docker Compose for PostgreSQL & Redis, Prisma schema with 9 models/tables, and `.env.example`.
- **Auth & Security**: JWT access + refresh tokens in `httpOnly`, `SameSite` cookies, bcrypt password hashing, Google OAuth 2.0 via Passport.js, Zod input validation, Helmet, CORS, and rate limiting.
- **Core Tracker**: Application CRUD, drag-and-drop Kanban board (`dnd-kit`) with optimistic updates & rollback, Applications list view with search/filter/sort/tags, `N` keyboard shortcut, and Job URL metadata autofill (`cheerio`).
- **Documents & Status History**: Resume/cover letter upload (`multer`), version labels, per-application linking, and immutable `status_history` timeline.
- **Reminders & Background Workers**: Separate BullMQ worker process (`server/src/worker.ts`) for due reminder emails with retries, Gmail sync polling, and weekly summaries, plus in-app `NotificationBell` and unified activity feed.
- **Gmail Integration**: Read-only OAuth consent flow, AES-256-GCM encrypted refresh tokens, company-matched email filtering, weighted rule-based classifier (with optional LLM fallback), and low-confidence review workflow.
- **Analytics & Polish**: Summary KPIs, FunnelChart, WeeklyActivityChart, ResumePerformanceChart (`recharts`), Dark Mode toggle, Skeleton loaders, ErrorBoundary, and GitHub Actions CI.
- **Testing**: 33+ sample email classifier unit tests, status machine & analytics unit tests, Supertest API + authorization isolation tests, and React Testing Library component tests.
