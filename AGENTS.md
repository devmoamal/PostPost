# AGENTS.md — PostPostApp

Open-source social media management platform (SaaS + Self-Hosted) with AI control via Remote MCP.
Starts with **X (Twitter) Free Tier**, architected from day one for multi-platform expansion.

---

## 1. Monorepo Layout (Bun Workspaces)

```text
PostPostApp/
├── apps/
│   ├── api/          # Bun + Hono + Drizzle ORM + PostgreSQL + Zod + Scheduler
│   ├── web/          # React 19 + Vite + TS + Tailwind + TanStack Query/Router + Zustand
│   └── mcp/          # Remote MCP Server (Bun + @modelcontextprotocol/sdk, Streamable HTTP)
├── packages/
│   └── shared/       # Shared Zod schemas, API response types, error codes, platform enums
├── docker/           # Dockerfiles & docker-compose for Dokploy / self-hosting
└── .env.example      # Complete env template (must stay in sync with env.config.ts)
```

---

## 2. Deployment Modes (SaaS + Self-Hosted)

- Controlled by `APP_MODE=saas | self-hosted` and `ALLOW_REGISTRATION=true | false`.
- **Single data model for both modes:** Every resource (`social_accounts`, `posts`, `api_keys`) is scoped to `userId`. Self-hosted simply disables open signup after initial owner setup.
- **Public GitHub repo rule:** Zero hardcoded secrets, domains, server IPs, or personal credentials anywhere in code, docs, or configs.

---

## 3. Architecture Rules

### Backend (`apps/api`)
- **Vertical slices:** `src/features/<feature>/{routes,services,repositories,schemas,mappers}/index.ts`.
- **Strict 3-tier boundary:** `Route → Service → Repository`. Never run Drizzle queries in routes or services.
- **Hono typing:** Always initialize routers with `new Hono<AppEnv>()`; validate all inputs with Zod (`validateBody`, `validateParams`, `validateQuery`).
- **Response envelope:** Always return `{ ok: true, data }` or `{ ok: false, error: { code, message, details? } }`.
- **Database (PostgreSQL + Drizzle):**
  - Use `uuidv7` for primary keys.
  - Use soft deletes (`deletedAt`) on core entities; repositories filter `isNull(table.deletedAt)` by default.
  - Index all foreign keys, `deletedAt`, and scheduled-post polling columns (`status`, `scheduledAt`).
- **DTOs & Secrets:** Always transform DB rows through `mappers/`. Never leak password hashes, OAuth tokens, or API key hashes.
- **Token encryption:** Encrypt all third-party OAuth `accessToken` and `refreshToken` at rest using `AES-256-GCM` with `ENCRYPTION_KEY`.
- **Platform abstraction:** Define a `SocialProvider` interface (`src/providers/types.ts`). Implement X under `src/providers/x/` so adding LinkedIn, Threads, or Bluesky requires only a new provider adapter.
- **Graceful shutdown:** Handle `SIGINT` / `SIGTERM` to stop the scheduler and close PostgreSQL pools cleanly.

### Frontend (`apps/web`)
- **Language & Direction:** English (`LTR`).
- **Feature slices:** `src/features/<feature>/{api,components,hooks,schemas,types}/` with a single public `index.ts` barrel. No deep cross-feature imports.
- **Data flow:** `Component → Custom Hook → TanStack Query → src/lib/api.ts`. Never call `fetch` inside `useEffect`; never duplicate server state in Zustand.
- **UI Primitives:** Build clean, accessible Tailwind components in `src/components/ui/`. Do **not** install or import `shadcn/ui` unless explicitly requested.
- **Design bar:** Intentional, distraction-free UI (Composer-first with live X preview, clean queue/calendar, clear connection & MCP key management). No generic AI dashboard filler.
- **Feedback:** Use `sonner` toasts for mutations, loading skeletons for async states, and error boundaries.

### Remote MCP Server (`apps/mcp`)
- **Transport:** Remote **Streamable HTTP** only (`/mcp`), deployed alongside `apps/api` on Dokploy.
- **Auth:** Per-user API Key via `X-API-Key: <api_key>` header (keys stored hashed in DB, revocable from UI).
- **Execution boundary:** Call `apps/api` (or shared domain layer) using the authenticated user's scope—never bypass validation, rate limits, or ownership checks.
- **Initial Tool Set:**
  - `list_connected_accounts`
  - `publish_post` (single post or thread)
  - `schedule_post`
  - `list_posts` (filter by status: draft, scheduled, published, failed)
  - `cancel_scheduled_post`
  - `delete_published_post`

---

## 4. X (Twitter) Scope & Paid-Tier TODO Policy

### Phase 1 — X API Free Tier (Implement Now)
- OAuth 2.0 Authorization Code with **PKCE** + `offline.access` scope.
- Automatic token refresh before expiry (serialized per account to prevent refresh races).
- Connect / disconnect X accounts and fetch own profile (`GET /2/users/me`).
- Publish single tweets & threads (`POST /2/tweets` with `reply.in_reply_to_tweet_id`).
- Delete tweets (`DELETE /2/tweets/:id`).
- Drafts, scheduling, and background publisher worker with retry/failure reason tracking.

### Deferred — X Paid Tier & Future Features (Mark with `TODO(x-paid-tier):`)
- Do **not** implement endpoints that fail on X Free Tier. Instead, keep provider interfaces extensible and place explicit comments where future hooks belong:
  - `// TODO(x-paid-tier): Media upload (images/video) when paid/v2 media access is enabled`
  - `// TODO(x-paid-tier): Fetch mentions, replies, and inbox conversations`
  - `// TODO(x-paid-tier): Sync timeline & post engagement analytics (likes, reposts, impressions)`
  - `// TODO(x-paid-tier): Search & quote-tweet monitoring`
  - `// TODO(x-paid-tier): Direct messages automation`

---

## 5. Non-Negotiable Hygiene

- **TypeScript strict mode:** Zero `any`, no `@ts-ignore`. (`@ts-expect-error` only with an inline reason.)
- **Logging:** No raw `console.log` in `apps/api` or `apps/mcp`; use the structured logger and redact tokens/headers.
- **Config:** Fail-fast Zod validation in `src/config/env.config.ts` for every app.
- **Verification:** Before completing a change, run typecheck and tests (`bun run typecheck`, `bun test`).
- **Keep docs lean:** Update `.env.example` whenever adding env vars; update this file only when architecture or conventions change.

---

## 6. Engineering Agents & EGM Workflow

Workspace agent personas live in `.agents/plugins/postpost-team/agents/`. Reference specs: [architecture.md](docs/designs/architecture.md) and [DESIGN.md](DESIGN.md).

| Agent | Owned Scope | Mandatory EGM Reviewers |
| :--- | :--- | :--- |
| `postpost-analyst` | Requirements, domain model, `docs/designs/*.md` | `egm-zoom-out`, `egm-design`, `egm-comprehension`, `egm-inventive-catalyst` |
| `postpost-ui` | `DESIGN.md`, tokens, wireframes, Anti-AI-Slop CSS/visual audits | `egm-zoom-out`, `egm-comprehension`, `egm-style` |
| `postpost-backend` | `packages/shared`, `apps/api`, `apps/mcp`, `docker/`, `.env.example` | `egm-codebase-details`, `egm-implementation-readiness` |
| `postpost-frontend` | `apps/web` (React 19, Vite, TanStack, custom `ui/` primitives) | `postpost-ui`, `egm-codebase-details` |
| `postpost-test` | Security, unit, integration, MCP contract, and E2E verification | `egm-codebase-details` (spec-vs-code drift gate) |

**4-Gate Delivery Pipeline:**
1. **Spec Draft (`postpost-analyst`):** Write domain/API/DB specs under `docs/designs/`. No production code yet.
2. **Goldfish Review (Parallel EGM):** Stateless Goldfish subagents review specs for YAGNI, security, and implementation readiness (`docs/designs/egm-review-report.md`).
3. **UI Lock (`postpost-ui`):** Lock tokens, typography, and wireframes in `DESIGN.md` and pass the Anti-AI-Slop + Remove-20% checks.
4. **Build & Test Gate (`postpost-backend` + `postpost-frontend` -> `postpost-test`):** Implement slices against approved specs, then pass `bun run typecheck`, `bun test`, visual checks, and Goldfish drift audit.

