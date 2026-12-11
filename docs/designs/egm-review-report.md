# EGM Goldfish Review Report — PostPostApp Phase 1 Specs

**Reviewed Documents:**
- `docs/designs/architecture.md`
- `DESIGN.md`

**Baseline Context:** `AGENTS.md`  
**Parallel Goldfish Reviewers (Stateless):**
1. `egm-zoom-out` (YAGNI, simplicity, premature abstraction, UI clutter)
2. `egm-design` (Security, X API Free Tier limits, concurrency, Docker/Dokploy infra)
3. `egm-implementation-readiness` (Missing contracts, DTOs, state machines, cross-doc drift)

---

## Consolidated Findings & Dispositions

### Blockers

| ID | Source | Scope | Finding Summary | Disposition |
| :--- | :--- | :--- | :--- | :--- |
| **B1** | `egm-zoom-out`, `egm-design` | `architecture.md` §6 | `TokenManager` held a PostgreSQL transaction and `pg_advisory_xact_lock` open across an outbound HTTP call to `api.x.com`, risking pool exhaustion and silent loss of single-use X refresh tokens on commit failure. | **Fixed** in `architecture.md` §6: DB reads/writes run in short transactions outside HTTP calls; single-flight in-process promise map serializes refreshes; `SIGTERM` drains in-flight refreshes. |
| **B2** | `egm-zoom-out`, `egm-design` | `architecture.md` §6, §7, §9 | Mixed single-node assumptions (boot-time migrations, in-process scheduler) with multi-replica primitives (`pg_advisory_xact_lock`, unguarded `claimToken`). | **Fixed** in `architecture.md` §7 & §9: Explicitly scopes Phase 1 `apps/api` to 1 replica, moves migrations to a dedicated release step, enforces `WHERE claim_token = $claimToken` on every worker update, adds `claimed_at` heartbeat, and ensures `EXISTS (post_items)` in stuck-job recovery. |
| **B3** | `egm-design`, `egm-implementation-readiness` | `architecture.md` §4.3, §8, §10 | OAuth PKCE `/x/callback` lacked browser-session binding (login-swap CSRF), atomic `consumed_at` consumption, and `?error=` handling; `oauth_states` DB table lacked cleanup. | **Fixed** in `architecture.md` §4 & §6: Replaced `oauth_states` table with an `AES-256-GCM` encrypted `HttpOnly; SameSite=Lax; Max-Age=600` `pp_oauth` cookie bound to `userId`, eliminating cleanup bloat and login-swap CSRF. |
| **B4** | `egm-design` | `architecture.md` §3, §4.1 | Self-hosted initial owner bootstrap had a TOCTOU race allowing two concurrent `/register` calls to create multiple owners. | **Fixed** in `architecture.md` §3 & §4.1: Added partial unique index `users_single_owner_uidx ON users ((1)) WHERE role = 'owner' AND deleted_at IS NULL` + optional `INITIAL_SETUP_TOKEN` + `403 REGISTRATION_DISABLED` handling on `23505`. |
| **B5** | `egm-zoom-out`, `egm-design`, `egm-implementation-readiness` | `architecture.md` §3–5, §8 | Dual JWT + `refresh_sessions` DB rotation + dual cookies lacked CSRF defense, broke on cross-origin `SameSite=Lax`, and triggered two-tab refresh reuse lockouts. | **Fixed** in `architecture.md` §4–5 & §9: Simplified web auth to a single opaque `pp_session` `HttpOnly; SameSite=Lax` cookie backed by `sessions` table + `Origin`/`Sec-Fetch-Site` CSRF guard + nginx same-origin `/api/` proxy. *(Flagged for user confirmation in Phase 1 approval gate.)* |
| **B6** | `egm-implementation-readiness` | `architecture.md` §4.5 vs `DESIGN.md` §5 | `DESIGN.md` allowed saving drafts without a connected X account, while `posts.socialAccountId` was `NOT NULL`. | **Fixed** in `architecture.md` §4.4: Made `posts.socialAccountId` nullable for `draft` status and enforced non-null on `schedule` / `publish`. |
| **B7** | `egm-implementation-readiness` | `architecture.md` §4.5, §8 vs `DESIGN.md` §5 | `posts.status = 'cancelled'` had no tab in `/queue`, and `POST /posts/:id/cancel` orphaned cancelled posts. | **Fixed** in `architecture.md` §7–8: `cancel` transitions `scheduled -> draft` (clearing `scheduledAt`), removing `'cancelled'` completely. |
| **B8** | `egm-implementation-readiness`, `egm-design` | `architecture.md` §4.6, §6, §8 | Missing exact Zod DTO/request/response shapes, `ErrorCode` enum, `PostStatus` transition table, `previousTweetId` tracking when resuming partial threads, and X weighted character rules. | **Fixed** in `architecture.md` §6, §8 & §11: Added `twitter-text` weighted char validation (`1..280`, URL=23, `.trim() >= 1`), `1..25` thread cap, immutable published `post_items` on `PATCH`, `previousTweetId` carry-over, explicit `PostStatus` transitions, and full REST/DTO/`ErrorCode` contracts. |
| **B9** | `egm-design` | `architecture.md` §3, §9 | `API_BASE_URL` mixed public browser redirects with internal Docker networking; `VITE_API_BASE_URL` baked domains at build time. | **Fixed** in `architecture.md` §3 & §9: Split `API_PUBLIC_URL` vs `API_INTERNAL_URL`, separated `API_PORT`/`MCP_PORT`, and configured `web` nginx to proxy `/api/` to `http://api:3000`. |

---

### Majors

| ID | Source | Scope | Finding Summary | Disposition |
| :--- | :--- | :--- | :--- | :--- |
| **M1** | `egm-zoom-out` | `architecture.md` §2, §8, §9 | `apps/mcp` as a separate container adds proxy hop vs mounting `/mcp` on `apps/api`. | **Evaluated & Kept per User Spec:** User explicitly selected separate `apps/api + apps/mcp` monorepo in `AGENTS.md` §1 & §3. Documented clean HTTP delegation and internal Docker routing. *(Noted as reversible option if user prefers single container.)* |
| **M2** | `egm-design`, `egm-implementation-readiness` | `architecture.md` §8, §9 | `apps/mcp` lacked `/health`, Bearer auth on `initialize`/`tools/list`, stateless vs stateful session lock, and error-mapping contract. | **Fixed** in `architecture.md` §8: Locked stateless Streamable HTTP (`sessionIdGenerator: undefined`), required Bearer validation on every `/mcp` call via `GET /api/v1/auth/me` (30s hash cache), added `GET /health`, and defined `CallToolResult` error mapping. |
| **M3** | `egm-design` | `architecture.md` §7, §10 | X Free Tier 24-hour user/app rate-limit headers (`x-*-limit-24hour-*`) were ignored; `lastError` risked dropping reset times. | **Fixed** in `architecture.md` §7: Parses 24h and 15m headers; fails fast on 24h exhaustion with explicit reset timestamp instead of burning retries. |
| **M4** | `egm-design`, `egm-implementation-readiness` | `architecture.md` §8 | `DELETE /posts/:id` had ambiguous `?deleteRemote` default, omitted `failed` partial-tweet cleanup and `publishing` (`409`) rejection, and failed on upstream X `404`. | **Fixed** in `architecture.md` §8: Rejects `publishing` (`409`), treats X `404` as already-deleted, clears `externalPostId` per deleted item, and defaults `?deleteRemote=false` (`true` from UI delete-published modal and MCP). |
| **M5** | `egm-design`, `egm-implementation-readiness` | `architecture.md` §4–5, §8 | Missing rate-limit implementation spec, `users.deletedAt IS NULL` check in auth middleware, API key scopes, and `AES-256-GCM` key rotation/AAD binding. | **Fixed** in `architecture.md` §4–5: Added `users.deletedAt IS NULL` check, `api_keys.scopes` (`posts:read`, `posts:write`, `posts:delete`), `ENCRYPTION_PREVIOUS_KEYS` + AAD binding, and explicit rate-limiter rules (`TRUSTED_PROXY_CIDRS`). |
| **M6** | `egm-implementation-readiness` | `architecture.md` §4.4, §8 | Reconnect X OAuth flow conflicted with unique index on `(userId, provider, providerAccountId)` without an explicit upsert; `oauth` `?error=` and soft-deleted account rendering unspecified. | **Fixed** in `architecture.md` §6 & §8: Specified `ON CONFLICT` upsert on reconnect, `?error=` redirect codes, and `LEFT JOIN` rendering for historical published posts. |
| **M7** | `egm-implementation-readiness` | `architecture.md` §6–7 | `SCHEDULER_POLL_MS min 5000` and hardcoded X base URL hindered fast deterministic tests. | **Fixed** in `architecture.md` §3 & §7: Added `X_API_BASE_URL` override (for test mocks) and exported `runSchedulerTick()` + `NODE_ENV=test` poll relaxation. |
| **M8** | `egm-zoom-out`, `egm-implementation-readiness` | `DESIGN.md` §1, §5, §6 | Custom Tailwind date picker/modals risked bloated code; per-preview `[Light | Dark]` toggle violated token isolation; `G then ...` chords and `[Zen Cmd+F]` conflicted; `?edit=` footer actions, pagination, `[User]` menu, and font bundling were missing. | **Fixed** in `DESIGN.md` §2–6: Mandated native `<dialog>`, `<select>`, `<input type="datetime-local">`; removed preview theme toggle and `G then ...` chords; fixed `Cmd/Ctrl + Shift + F`; added `?edit=` footer states, Queue pagination/filter/tab counts, `[User]` menu, `@fontsource` bundling, and pre-hydration theme script. |

---

### Nits Fixed
- Removed unused `users.role` complexity? Kept `'owner' | 'member'` strictly for self-hosted single-owner bootstrap uniqueness (`users_single_owner_uidx`), and dropped redundant `api_keys.revokedAt` in favor of `deletedAt`.
- Standardized `retryCount` semantics (1 initial attempt + up to 3 retries = max 4 attempts).
- Clarified UTC API timestamps vs local browser formatting in Queue, Tweet 1 `[Up][Dn][x]` visibility when `items.length > 1`, and added `POST /api/v1/auth/change-password` + `GET /api/v1/auth/config` (`mcpPublicUrl`).
