# Security Policy & Design Decisions

## Security Controls Implemented

1. **Production Secret Enforcement (`server/src/config/env.ts`)**
   - Development/test defaults are rejected when `NODE_ENV=production` (`dev-*` prefixes, placeholder `TOKEN_ENCRYPTION_KEY`, or reused secrets across `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `OAUTH_STATE_SECRET`).

2. **SSRF Protection on Job-URL Autofill (`server/src/services/autofill.service.ts`)**
   - Restricts schemes to `http:` and `https:`.
   - Resolves DNS records (`dns.lookup(..., { all: true })`) and rejects loopback (`127.0.0.0/8`, `::1`), unspecified (`0.0.0.0`, `::`), private RFC 1918 (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), link-local / cloud metadata (`169.254.0.0/16`, `fe80::/10`), carrier-grade NAT (`100.64.0.0/10`), IPv6 ULA (`fc00::/7`), and IPv4-mapped IPv6 (`::ffff:*`) addresses.
   - Disables automatic redirects (`redirect: 'manual'`), re-validating every redirect hop (up to 3 hops) and capping response body reads at 1 MB.

3. **Authenticated Resume Storage & Magic-Byte Validation (`server/src/controllers/documents.controller.ts`, `server/src/utils/fileValidation.ts`)**
   - Removed public static `/uploads` serving.
   - Files are stored under random `crypto.randomUUID()` names and validated by magic bytes (`%PDF-`, OLE2 `.doc`, ZIP `.docx`, valid UTF-8 `.txt`) after upload; mismatches are deleted immediately.
   - Downloads are served exclusively through `GET /api/documents/:id/file` with ownership enforcement (`userId`) and `X-Content-Type-Options: nosniff`.

4. **CSRF Protection (`server/src/middleware/csrf.ts`)**
   - Double-submit CSRF token (`csrf_token` cookie + `X-CSRF-Token` header verified with `crypto.timingSafeEqual`) on state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`).
   - Validates `Origin` header against `CLIENT_URL`.

5. **Revocable Refresh Tokens with Reuse Detection (`server/src/controllers/auth.controller.ts`, `prisma/schema.prisma`)**
   - Refresh tokens include unique `jti` values and are stored as SHA-256 hashes in `refresh_tokens`.
   - `/api/auth/refresh` rotates tokens (revoking the presented token and issuing a new pair). Presenting an already-revoked token triggers reuse detection and revokes all active refresh tokens for that user.
   - `/api/auth/logout` revokes the active refresh token server-side.

6. **Separate OAuth State Secret & Single-Use Nonce (`server/src/controllers/gmail.controller.ts`)**
   - Gmail OAuth `state` JWTs are signed with `OAUTH_STATE_SECRET` (separate from `JWT_ACCESS_SECRET`) and bound to a single-use `nonce` verified against an `httpOnly` cookie and a replay-prevention cache.

## Known Limitations & Residual Risks

- **DNS Rebinding (SSRF)**: Checking DNS before `fetch()` prevents standard SSRF and redirect-based SSRF, though a determined attacker controlling an authoritative DNS server with a 0s TTL could still attempt a TOCTOU DNS rebinding attack between `dns.lookup` and `fetch` socket connection.
- **Ephemeral Local Disk Storage**: Local disk uploads under `server/uploads/` are suitable for local development, but PaaS hosts with ephemeral filesystems (such as Render) wipe local files on redeploy. Use private S3 or Cloudinary signed URLs for production persistence.
- **Google OAuth App Verification**: While in portfolio/development mode, keep the Google Cloud OAuth consent screen in **Testing** mode and register test users (such as the demo account).
