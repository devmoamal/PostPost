# PostPostApp — Phase 1 Technical Architecture

**Status:** Goldfish-Reviewed Specification (Pending Final Approval)  
**Scope:** Phase 1 (X / Twitter Free Tier, SaaS + Self-Hosted, Remote MCP Server)  
**Owner:** `postpost-analyst`

---

## 1. Goals & Non-Goals

### Phase 1 Goals
1. Run one unified codebase and database schema across multi-user SaaS (`APP_MODE=saas`) and private self-hosted deployments (`APP_MODE=self-hosted`) on PostgreSQL.
2. Authenticate web users with opaque session cookies (`pp_session`), encrypt third-party OAuth tokens at rest (`AES-256-GCM` with AAD + key rotation), and scope every resource to `userId`.
3. Connect one or more X (Twitter) accounts per user using OAuth 2.0 Authorization Code with PKCE (`offline.access`) and serialized in-process token refresh.
4. Create, edit, schedule, publish, retry, cancel (back to draft), and delete single tweets and threads (1–25 items) on X Free Tier (`POST /2/tweets`, `DELETE /2/tweets/:id`, `GET /2/users/me`).
5. Expose a stateless Remote Streamable HTTP MCP Server (`apps/mcp`, `/mcp`) authenticated per user with scoped, revocable `X-API-Key` API keys, delegating all calls to `apps/api`.
6. Ship multi-stage Dockerfiles and `docker/docker-compose.yml` ready for Dokploy with zero hardcoded secrets.

### Phase 1 Non-Goals (Deferred with `TODO(x-paid-tier):`)
- Media upload (images, GIFs, video) — deferred until paid/v2 media access is enabled.
- Timeline reading, mentions/replies inbox, quote-tweet monitoring, and search.
- Post engagement analytics (likes, reposts, impressions).
- Direct Messages automation.
- Additional social providers (LinkedIn, Threads, Bluesky) — prepared via `SocialProvider`, implemented after Phase 1.

---

## 2. Monorepo & Package Boundaries

```text
PostPostApp/
├── package.json              # Bun workspace root ("apps/*", "packages/*")
├── tsconfig.base.json        # Strict TS (strict, noUncheckedIndexedAccess, noImplicitOverride)
├── .env.example              # Synced environment contract across all apps
├── packages/
│   └── shared/               # Pure TS + Zod only (zero DB/HTTP runtime deps)
│       ├── src/enums/        # SocialPlatform, PostStatus, AccountStatus, AppMode, ApiKeyScope, ErrorCode
│       ├── src/schemas/      # Shared request/response/pagination/MCP Zod schemas + weighted char counter
│       └── src/types/        # ApiSuccess<T>, ApiError, DTO interfaces
├── apps/
│   ├── api/                  # Bun + Hono + Drizzle ORM + PostgreSQL + In-process Scheduler (1 replica in Phase 1)
│   ├── web/                  # React 19 + Vite + Tailwind + TanStack Router/Query + Zustand (nginx proxy in prod)
│   └── mcp/                  # Bun + Hono + @modelcontextprotocol/sdk (Stateless Streamable HTTP)
└── docker/                   # api.Dockerfile, web.Dockerfile, mcp.Dockerfile, docker-compose.yml
```

Dependency direction:
- `apps/api` -> `packages/shared`
- `apps/web` -> `packages/shared`
- `apps/mcp` -> `packages/shared` (communicates exclusively with `apps/api` over HTTP; never accesses PostgreSQL directly)

---

## 3. Deployment Modes & Environment Contract

### Environment Variables (`src/config/env.config.ts`)
Every app parses env vars with Zod on boot and exits non-zero on invalid or missing values.

| Variable | App | Description |
| :--- | :--- | :--- |
| `NODE_ENV` | api, mcp | `development \| test \| production` |
| `APP_MODE` | api | `saas \| self-hosted` |
| `ALLOW_REGISTRATION` | api | `true \| false` (enforced after initial owner exists in `self-hosted`) |
| `INITIAL_SETUP_TOKEN` | api | Optional secret required on first `self-hosted` owner registration if set |
| `API_PORT` | api | HTTP listen port (default `3000`) |
| `MCP_PORT` | mcp | HTTP listen port (default `3001`) |
| `DATABASE_URL` | api | PostgreSQL connection string (`postgres://...`) |
| `PG_POOL_MAX` | api | Max PostgreSQL connections (default `15`) |
| `ENCRYPTION_KEY` | api | Current key in `<kid>:<base64-32-bytes>` format (e.g. `k1:...`) for `AES-256-GCM` |
| `ENCRYPTION_PREVIOUS_KEYS` | api | Optional comma-separated `<kid>:<base64-32-bytes>` keys for zero-downtime key rotation |
| `SESSION_TTL_DAYS` | api | Web session lifetime in days (default `30`) |
| `API_PUBLIC_URL` | api | Public external base URL of API/proxy (used to derive default `X_REDIRECT_URI`) |
| `API_INTERNAL_URL` | mcp | Internal URL to reach `apps/api` (e.g. `http://api:3000`) |
| `WEB_ORIGIN` | api | Allowed CORS origin & post-OAuth redirect base (e.g. `https://app.example.com`) |
| `TRUSTED_PROXY_CIDRS` | api | Optional comma-separated proxy CIDRs for `X-Forwarded-For` rate limiting |
| `X_CLIENT_ID` | api | X Developer App OAuth 2.0 Client ID |
| `X_CLIENT_SECRET` | api | X Developer App OAuth 2.0 Client Secret |
| `X_REDIRECT_URI` | api | Optional override; defaults to `${API_PUBLIC_URL}/api/v1/social-accounts/x/callback` |
| `X_API_BASE_URL` | api | Optional override (default `https://api.x.com`, overridden in tests) |
| `MCP_PUBLIC_URL` | api | Public MCP endpoint URL returned by `GET /api/v1/auth/config` for UI display |
| `SCHEDULER_POLL_MS` | api | Optional poll interval ms (default `15000`; `min 5000` in prod, `min 50` in `test`) |
| `VITE_API_BASE_URL` | web | Optional API base URL for Vite client (empty when using nginx `/api/` proxy) |

### SaaS vs Self-Hosted Owner Bootstrap
- Both modes share the same `userId`-scoped queries.
- **`APP_MODE=saas`:** Registration is open whenever `ALLOW_REGISTRATION=true`. Users receive `role='member'`.
- **`APP_MODE=self-hosted`:**
  - The first registered user receives `role='owner'`. A database partial unique index (`users_single_owner_uidx` on `(1) WHERE role = 'owner' AND deleted_at IS NULL`) prevents concurrent TOCTOU races from creating multiple owners; a `23505` unique violation on that index returns `403 REGISTRATION_DISABLED`.
  - If `INITIAL_SETUP_TOKEN` is set, the first owner registration must supply a matching `setupToken` (checked via timing-safe comparison).
  - Once an owner exists and `ALLOW_REGISTRATION=false`, `POST /api/v1/auth/register` returns `403 REGISTRATION_DISABLED`.
  - `GET /api/v1/auth/config` exposes `{ appMode, registrationOpen, hasOwner, setupTokenRequired, mcpPublicUrl }`.

---

## 4. PostgreSQL Data Model (Drizzle ORM)

All entity primary keys use application-generated `uuidv7` (`Bun.randomUUIDv7()`). All timestamps are `timestamptz` UTC. Soft-deletable entities use `deletedAt` (`timestamptz`, nullable), and repositories filter `isNull(table.deletedAt)` by default.

### Tables & Indexes

#### 1. `users`
- `id`: `uuid` PK
- `email`: `text` NOT NULL (trimmed, lowercased)
- `passwordHash`: `text` NOT NULL (Argon2id via `Bun.password.hash`)
- `name`: `text` NOT NULL
- `role`: `text` NOT NULL (`'owner' | 'member'`)
- `createdAt`, `updatedAt`, `deletedAt`
- **Indexes:**
  - Partial unique index `users_email_active_uidx` on `(email) WHERE deleted_at IS NULL`.
  - Partial unique index `users_single_owner_uidx` on `((1)) WHERE role = 'owner' AND deleted_at IS NULL`.
  - Index on `deletedAt`.

#### 2. `sessions`
Opaque web sessions (replaces stateless JWT + refresh rotation complexity).
- `id`: `uuid` PK
- `userId`: `uuid` NOT NULL FK -> `users.id` (ON DELETE CASCADE)
- `tokenHash`: `text` NOT NULL (SHA-256 hex of 32-byte random opaque token)
- `expiresAt`: `timestamptz` NOT NULL
- `createdAt`: `timestamptz` NOT NULL
- **Indexes:** Unique index on `tokenHash`; index on `(userId, expiresAt)`.

#### 3. `social_accounts`
- `id`: `uuid` PK
- `userId`: `uuid` NOT NULL FK -> `users.id`
- `provider`: `text` NOT NULL (`'x'`)
- `providerAccountId`: `text` NOT NULL
- `username`: `text` NOT NULL
- `displayName`: `text` NOT NULL
- `avatarUrl`: `text` NULL
- `accessTokenEncrypted`: `text` NOT NULL (`AES-256-GCM` with AAD)
- `refreshTokenEncrypted`: `text` NULL (`AES-256-GCM` with AAD)
- `tokenExpiresAt`: `timestamptz` NULL
- `scopes`: `text[]` NOT NULL
- `status`: `text` NOT NULL (`'active' | 'expired' | 'revoked'`)
- `createdAt`, `updatedAt`, `deletedAt`
- **Indexes:**
  - Partial unique index `social_accounts_owner_provider_uidx` on `(userId, provider, providerAccountId) WHERE deleted_at IS NULL`.
  - Indexes on `userId`, `deletedAt`, `status`.

#### 4. `posts`
- `id`: `uuid` PK
- `userId`: `uuid` NOT NULL FK -> `users.id`
- `socialAccountId`: `uuid` NULL FK -> `social_accounts.id` *(nullable ONLY when `status = 'draft'`; enforced non-null in service before scheduling or publishing)*
- `status`: `text` NOT NULL (`'draft' | 'scheduled' | 'publishing' | 'published' | 'failed'`)
- `scheduledAt`: `timestamptz` NULL
- `publishedAt`: `timestamptz` NULL
- `claimedAt`: `timestamptz` NULL
- `claimToken`: `uuid` NULL
- `retryCount`: `integer` NOT NULL DEFAULT `0`
- `nextAttemptAt`: `timestamptz` NULL
- `lastError`: `text` NULL
- `createdAt`, `updatedAt`, `deletedAt`
- **Indexes:**
  - Composite partial index `posts_scheduler_poll_idx` on `(status, scheduledAt, nextAttemptAt) WHERE deleted_at IS NULL`.
  - Composite index on `(userId, status, createdAt)` and indexes on `socialAccountId`, `deletedAt`.

#### 5. `post_items`
- `id`: `uuid` PK
- `postId`: `uuid` NOT NULL FK -> `posts.id` (ON DELETE CASCADE)
- `position`: `integer` NOT NULL (`0..24`)
- `content`: `text` NOT NULL (1..280 X weighted characters)
- `externalPostId`: `text` NULL
- `publishedAt`: `timestamptz` NULL
- `createdAt`, `updatedAt`
- **Indexes:** Unique index on `(postId, position)` and index `post_items_post_id_idx` on `postId`.
- **Future Hook:** `// TODO(x-paid-tier): Add media_ids attachment relation when paid/v2 media upload is enabled`.

#### 6. `api_keys`
- `id`: `uuid` PK
- `userId`: `uuid` NOT NULL FK -> `users.id`
- `name`: `text` NOT NULL
- `keyPrefix`: `text` NOT NULL (first 12 chars, e.g. `pp_live_9f3a`)
- `keyHash`: `text` NOT NULL (SHA-256 hex)
- `scopes`: `text[]` NOT NULL (`['posts:read', 'posts:write', 'posts:delete']` — user selects scopes at creation)
- `lastUsedAt`: `timestamptz` NULL
- `createdAt`, `updatedAt`, `deletedAt` *(soft-deleted = revoked immediately)*
- **Indexes:** Unique index on `keyHash`; index on `userId`, `deletedAt`.

---

## 5. Security, Authentication, CSRF & Rate Limiting

### `AES-256-GCM` Envelope (`apps/api/src/lib/crypto.ts`)
- Validated at boot: decoded key length must equal exactly `32` bytes.
- Format: `v1:<kid>:<12-byte-iv-b64url>:<16-byte-tag-b64url>:<ciphertext-b64url>`.
- Additional Authenticated Data (AAD): `${table}:${rowId}:${column}` (or `oauth_cookie:${userId}` for PKCE state cookie), preventing cross-row ciphertext substitution.
- Decrypts using `ENCRYPTION_KEY` or any fallback key in `ENCRYPTION_PREVIOUS_KEYS`.

### Authentication & CSRF Policy
1. **Web Session (`pp_session` cookie):**
   - `HttpOnly; SameSite=Lax; Path=/; Secure` (in `production`).
   - Verified on every request by SHA-256 hashing the cookie, joining `sessions` + `users`, asserting `sessions.expiresAt > now()` and `users.deletedAt IS NULL`.
   - **CSRF Protection:** All mutating requests (`POST`, `PATCH`, `PUT`, `DELETE`) authenticated via `pp_session` verify `Origin` matches `WEB_ORIGIN` (or `Sec-Fetch-Site` is `same-origin`/`none` when `Origin` is absent in same-origin setups) and reject mismatches with `403 FORBIDDEN`.
2. **API Key (`X-API-Key: pp_live_...`):**
   - Verified by SHA-256 lookup on `api_keys` joined with `users` (`api_keys.deletedAt IS NULL AND users.deletedAt IS NULL`).
   - Enforces `api_keys.scopes` per endpoint (`posts:read`, `posts:write`, `posts:delete`).
   - Updates `lastUsedAt` asynchronously only when `lastUsedAt IS NULL` or older than `60s`.
   - Web-only sensitive endpoints (API key create/revoke, X OAuth connect/disconnect, password change) reject `authMethod === 'api_key'` with `403 FORBIDDEN`.
3. **CORS Middleware:** Configured strictly for `WEB_ORIGIN` with `credentials: true`, allowing `Content-Type` and `X-API-Key`. In production Docker deployments, `web` nginx reverse-proxies `/api/*` on the same origin, eliminating cross-domain cookie issues.

### Rate Limiting (`apps/api/src/middlewares/rateLimit.middleware.ts`)
- Phase 1 runs 1 `apps/api` replica, using an in-memory sliding-window limiter:
  - Auth endpoints (`/login`, `/register`): `10` requests / min per client IP (resolved via `TRUSTED_PROXY_CIDRS`).
  - Mutating `/api/v1/*` routes: `60` requests / min per `userId`.
  - Exceeding limits returns `429 RATE_LIMITED` with `Retry-After` header.

### Logger & DTO Redaction
- Structured JSON logger (`pino`) redacts `req.headers['x-api-key']`, `req.headers.authorization`, `req.headers.cookie`, `password`, `currentPassword`, `newPassword`, `accessToken`, `refreshToken`, `codeVerifier`, and `apiKey`.
- All HTTP responses serialize strictly through `mappers/`.

---

## 6. `SocialProvider` Abstraction & X (Twitter) Free Tier

### Provider Contract (`apps/api/src/providers/types.ts`)
```ts
export interface SocialProvider {
  readonly platform: SocialPlatform;
  buildAuthUrl(input: { state: string; codeChallenge: string; redirectUri: string }): string;
  exchangeCode(input: { code: string; codeVerifier: string; redirectUri: string }): Promise<OAuthTokenSet>;
  refreshAccessToken(refreshToken: string): Promise<OAuthTokenSet>;
  getProfile(accessToken: string): Promise<ExternalProfile>;
  publishThread(input: {
    accessToken: string;
    items: Array<{ id: string; content: string; externalPostId: string | null }>;
    onItemPublished: (itemId: string, externalPostId: string) => Promise<void>;
  }): Promise<PublishThreadResult>;
  deletePost(input: { accessToken: string; externalPostId: string }): Promise<'deleted' | 'not_found'>;
  // TODO(x-paid-tier): uploadMedia, fetchMentions, getPostMetrics
}
```
Tests inject a mock `SocialProvider` (or override `X_API_BASE_URL`) without touching live `api.x.com`.

### X OAuth 2.0 PKCE via Encrypted Ephemeral Cookie (`pp_oauth`)
Eliminates the `oauth_states` table and login-swap CSRF in one mechanism:
1. `POST /api/v1/social-accounts/x/connect` (session-only) generates 256-bit `state` + `code_verifier` (`S256` challenge), encrypts `{ state, codeVerifier, userId, expiresAt }` with `AES-256-GCM` (AAD `oauth_cookie:${userId}`), sets `pp_oauth` (`HttpOnly; SameSite=Lax; Path=/api/v1/social-accounts/x/callback; Max-Age=600`), and returns `{ authorizeUrl }`.
2. `GET /api/v1/social-accounts/x/callback`:
   - Always clears `pp_oauth`.
   - If `?error=...` is returned by X (e.g. `access_denied`), redirects safely to `${WEB_ORIGIN}/accounts?error=oauth_denied`.
   - Requires valid `pp_session` AND `pp_oauth` cookie, decrypts `pp_oauth`, asserts `payload.userId === currentUser.id`, `payload.state === query.state`, and `payload.expiresAt > now()`.
   - Exchanges code at `/2/oauth2/token`, fetches profile once via `GET /2/users/me?user.fields=profile_image_url,name,username` (never polled periodically to conserve Free Tier quota), and **upserts** `social_accounts` on `(userId, provider, providerAccountId) WHERE deleted_at IS NULL` (setting `status = 'active'` and fresh encrypted tokens, supporting clean Reconnects).
   - Redirects to `${WEB_ORIGIN}/accounts?connected=x`.

### Serialized Token Refresh (No DB Transaction Across HTTP)
1. `TokenManager.getValidAccessToken(socialAccountId, { forceRefresh?: boolean })` deduplicates concurrent calls via an in-process `Map<string, Promise<string>>` (Phase 1 runs 1 `apps/api` replica).
2. Reads encrypted tokens in a short DB query and releases the DB connection immediately.
3. If `tokenExpiresAt <= now + 120s` (or `forceRefresh === true`):
   - If `refreshTokenEncrypted === null`, marks `status = 'expired'` and throws `SOCIAL_ACCOUNT_REAUTH_REQUIRED`.
   - Calls X `POST /2/oauth2/token` (15s timeout) *outside* any DB transaction.
   - Commits new encrypted `accessToken`, `refreshToken`, `tokenExpiresAt` in a short DB update (retried up to 3 times on transient DB errors).
   - On X `400 invalid_grant` / `401`, marks `social_accounts.status = 'expired'` and throws `SOCIAL_ACCOUNT_REAUTH_REQUIRED`.
4. If an upstream tweet call unexpectedly receives `401`, `XProvider` wrapper retries once via `getValidAccessToken(id, { forceRefresh: true })`.

### Thread Publishing & Partial Resume
- `publishThread` iterates `items` ordered by `position` (`0..N`):
  - Tracks `let previousTweetId: string | null = null`.
  - If `item.externalPostId !== null`, sets `previousTweetId = item.externalPostId` and skips re-posting (preventing duplicate tweets on retry).
  - Otherwise posts `POST /2/tweets` (15s per-tweet timeout) with `reply: previousTweetId ? { in_reply_to_tweet_id: previousTweetId } : undefined`, immediately persists `externalPostId` + `publishedAt` via `onItemPublished`, updates `previousTweetId`, and updates `posts.claimedAt = now()` as a lease heartbeat.

---

## 7. Post State Machine & Background Scheduler

### Allowed `PostStatus` Transitions
- `draft -> scheduled` (requires non-null active `socialAccountId` + `scheduledAt > now() + 30s`)
- `draft -> publishing` (requires non-null active `socialAccountId`)
- `scheduled -> draft` (via `POST /api/v1/posts/:id/cancel` or `PATCH`, clears `scheduledAt`, `nextAttemptAt`)
- `scheduled -> publishing` (scheduler claim or manual `POST /:id/publish`)
- `publishing -> published | scheduled | failed` (exclusively by the holder matching `WHERE id = $1 AND claim_token = $2 AND status = 'publishing'`)
- `failed -> draft` (via `PATCH` converting back to draft)
- `failed -> scheduled` (via `PATCH` rescheduling; resets `retryCount = 0`, `nextAttemptAt = null`, `lastError = null`)
- `failed -> publishing` (via manual `POST /:id/publish`; resets `retryCount = 0`, `nextAttemptAt = null`, `lastError = null`)
- **Immutability on `PATCH`:** On `failed` posts with partial success, any `post_item` with `externalPostId !== null` is immutable (content, position, and existence cannot be altered); only trailing unpublished items (`externalPostId IS NULL`) may be edited/added/removed.

### Scheduler Loop (`apps/api/src/workers/scheduler.worker.ts`)
- Phase 1 deploys `1` `apps/api` replica.
- Uses a non-overlapping `setTimeout` loop (`SCHEDULER_POLL_MS`, default `15000`) and exports `runSchedulerTick()` for deterministic tests.
- Maintains a per-`socialAccountId` in-process concurrency limit of `1` so posts for the same account publish sequentially without `429` bursts.
- **Atomic Claim:** `UPDATE posts SET status = 'publishing', claimed_at = now(), claim_token = $1, updated_at = now() WHERE id IN (SELECT id FROM posts WHERE deleted_at IS NULL AND status = 'scheduled' AND scheduled_at <= now() AND (next_attempt_at IS NULL OR next_attempt_at <= now()) ORDER BY scheduled_at ASC LIMIT 10 FOR UPDATE SKIP LOCKED) RETURNING *`.
- **Stuck-Job Recovery (5-minute lease):** Atomically claims `status = 'publishing' AND claimed_at < now() - interval '5 minutes' AND EXISTS (SELECT 1 FROM post_items WHERE post_id = posts.id)` with `FOR UPDATE SKIP LOCKED`. If all items have `externalPostId`, marks `published`; otherwise increments `retryCount` and transitions to `scheduled` (with exponential backoff + `lastError = 'Publishing lease expired'`) or `failed` if `retryCount >= 3`.
- **Retry Policy (1 initial attempt + up to 3 retries = max 4 attempts):**
  - Parses X `x-user-limit-24hour-remaining/reset`, `x-app-limit-24hour-remaining/reset`, `x-rate-limit-remaining/reset`, and `retry-after`.
  - If 24-hour / monthly cap is exhausted (remaining `0` and reset > 15 min away), marks `failed` immediately with exact reset time in `lastError` (`RATE_LIMIT_EXHAUSTED`) instead of silently delaying a scheduled post by 24h.
  - On short `429` (`<= 15m`), `5xx`, or network timeout: if `retryCount < 3`, resets to `scheduled` with `retryCount + 1` and `nextAttemptAt = now + max(60s * 2^retryCount, resetDelay)`.
  - On `400`, `401`, `403`, or expired social account: marks `failed` immediately with parsed X error detail.
- **Periodic Cleanup:** Every hour prunes expired `sessions` (`expires_at < now()`).
- **Graceful Shutdown:** `SIGINT`/`SIGTERM` stops scheduling new ticks, awaits in-flight scheduler ticks and `TokenManager` refreshes (bounded by `stop_grace_period: 30s`), then closes PostgreSQL pool.

---

## 8. Shared Contracts, REST API & Remote MCP Server

### Shared Validation (`packages/shared`)
- **Weighted Character Count:** Uses pure-TS X v3 weighted character counter (`getWeightedTweetLength(content)` in `@postpost/shared`: NFC normalization, 23-char HTTP/HTTPS URL weighting, code point ranges, `weightedLength <= 280` and `content.trim().length >= 1`).
- **Thread Cap:** `items` array length `1..25`.
- **`ErrorCode` Enum:** `VALIDATION_ERROR` (400), `UNAUTHORIZED` (401), `FORBIDDEN` (403), `REGISTRATION_DISABLED` (403), `NOT_FOUND` (404), `INVALID_STATE_TRANSITION` (409), `CONFLICT` (409), `RATE_LIMITED` (429), `SOCIAL_ACCOUNT_REAUTH_REQUIRED` (422), `PROVIDER_ERROR` (502), `INTERNAL_ERROR` (500).
- **Pagination Envelope:** `{ items: T[], meta: { page, limit, total, totalPages } }` (`page >= 1`, `limit` default `20`, max `100`).

### REST Endpoints (`/api/v1`)
- **Health:** `GET /health/live` (`200`), `GET /health/ready` (`SELECT 1`, `200`/`503`).
- **Auth:**
  - `GET /api/v1/auth/config` -> `{ appMode, registrationOpen, hasOwner, setupTokenRequired, mcpPublicUrl }`
  - `POST /api/v1/auth/register` -> `{ email, password (min 8, max 128), name, setupToken? }` -> sets `pp_session`, returns `{ user }`
  - `POST /api/v1/auth/login` -> `{ email, password }` -> sets `pp_session`, returns `{ user }`
  - `POST /api/v1/auth/logout` -> deletes session, clears `pp_session`
  - `POST /api/v1/auth/change-password` (session only) -> `{ currentPassword, newPassword }` -> updates hash, revokes other sessions
  - `GET /api/v1/auth/me` -> `{ user }`
- **Social Accounts:**
  - `GET /api/v1/social-accounts` -> `{ items: SocialAccountDto[] }`
  - `POST /api/v1/social-accounts/x/connect` (session only) -> sets `pp_oauth`, returns `{ authorizeUrl }`
  - `GET /api/v1/social-accounts/x/callback` -> verifies session + `pp_oauth`, upserts account, redirects to `${WEB_ORIGIN}/accounts?connected=x` (or `?error=...`)
  - `DELETE /api/v1/social-accounts/:id` (session only) -> soft-deletes account, transitions its `scheduled` posts back to `draft` with `socialAccountId = null` (rejects `409` if a post is actively `publishing`). Historical `published` posts use `LEFT JOIN` without `deletedAt` filter to show `@username (disconnected)`.
- **Posts:**
  - `GET /api/v1/posts?status=&socialAccountId=&page=1&limit=20` -> returns `{ items: PostDto[], meta, counts: { scheduled, draft, published, failed } }`. Sort order: `scheduledAt ASC` when `status=scheduled`; `createdAt DESC` otherwise.
  - `GET /api/v1/posts/:id` -> `{ post: PostDto }`
  - `POST /api/v1/posts` (`posts:write`) -> `{ socialAccountId?: uuid | null, items: string[], scheduledAt?: ISO8601Offset, publishNow?: boolean }` (`scheduledAt` and `publishNow` mutually exclusive; `scheduledAt > now() + 30s`). If `publishNow: true`, atomically sets `publishing`: single-item executes inline (returns `200` with `published` or `422`/`502` with updated `failed` post), multi-item dispatches immediately in background (returns `202` with `publishing` post).
  - `PATCH /api/v1/posts/:id` (`posts:write`) -> `{ socialAccountId?, items?, scheduledAt?, status?: 'draft' | 'scheduled' }`
  - `POST /api/v1/posts/:id/publish` (`posts:write`) -> atomically claims `draft | scheduled | failed`, resets `retryCount = 0`, executes as above.
  - `POST /api/v1/posts/:id/cancel` (`posts:write`) -> `scheduled -> draft` (clears `scheduledAt`, `nextAttemptAt`).
  - `DELETE /api/v1/posts/:id?deleteRemote=false` (`posts:delete`) -> rejects `publishing` (`409`). If `deleteRemote=true` and `published`/`failed`, deletes any `post_items` with `externalPostId !== null` via X (`404` treated as already-deleted, clearing `externalPostId` per deleted item before soft-deleting `posts`).
- **API Keys (session only):**
  - `GET /api/v1/api-keys` -> `{ items: ApiKeyDto[] }`
  - `POST /api/v1/api-keys` -> `{ name, scopes }` -> returns `{ apiKey, secret }` (shown once)
  - `DELETE /api/v1/api-keys/:id` -> soft-deletes key (`deletedAt = now()`)

### Remote MCP Server (`apps/mcp`)
- **Mode:** Stateless Streamable HTTP (`WebStandardStreamableHTTPServerTransport` with `sessionIdGenerator: undefined`) at `POST /mcp`, plus `GET /health` returning `200 { ok: true }`.
- **Auth Middleware:** Every `/mcp` request (including `initialize` and `tools/list`) validates `X-API-Key: <pp_live_key>` against `GET ${API_INTERNAL_URL}/api/v1/auth/me` forwarding the `X-API-Key` header (cached in-memory for 30s keyed by SHA-256 of the key; evicted on any `401`). Missing/invalid keys receive `401` before reaching the MCP transport.
- **Error Mapping:** Any `{ ok: false, error }` from `apps/api` maps cleanly to MCP `CallToolResult` `{ isError: true, content: [{ type: 'text', text: `${error.code}: ${error.message}` }] }`.
- **6 Tools:** `list_connected_accounts`, `publish_post`, `schedule_post`, `list_posts`, `cancel_scheduled_post`, `delete_published_post` (calls `DELETE /api/v1/posts/:id?deleteRemote=true`).

---

## 9. Docker & Dokploy Deployment

- `docker/api.Dockerfile`: Multi-stage `oven/bun:1.2-alpine`, runs `apps/api`.
- `docker/mcp.Dockerfile`: Multi-stage `oven/bun:1.2-alpine`, runs `apps/mcp` (`API_INTERNAL_URL=http://api:3000`).
- `docker/web.Dockerfile`: Builds `apps/web` static bundle, serves via `nginx:alpine` with SPA fallback AND reverse-proxies `/api/` -> `http://api:3000` (so `pp_session` cookies are strictly same-origin and no build-time domain bake-in is required).
- `docker/docker-compose.yml`:
  - One-shot `migrate` service (`bun run db:migrate`) that completes before `api` starts (`depends_on: migrate: condition: service_completed_successfully`).
  - `api` (`1` replica, `stop_grace_period: 30s`, healthcheck `/health/ready`).
  - `mcp` (`healthcheck` `/health`, `depends_on: api: condition: service_healthy`).
  - `web` (`depends_on: api: condition: service_healthy`).
  - Optional `postgres` service under `profiles: ["with-db"]` for standalone self-hosting alongside external Dokploy PostgreSQL support.
