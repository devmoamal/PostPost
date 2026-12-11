# PostPost

Open-source social media management platform (**SaaS + Self-Hosted**) with AI agent control over **Remote Streamable HTTP MCP**.  
Phase 1 starts with **X (Twitter) Free Tier**, backed by an extensible `SocialProvider` architecture for multi-platform expansion.

---

## Features (Phase 1 — X Free Tier)

- **SaaS & Self-Hosted Modes:** Controlled by `APP_MODE=saas | self-hosted` and `ALLOW_REGISTRATION=true | false`. In `self-hosted` mode, the first user claims `owner` atomically (with optional `INITIAL_SETUP_TOKEN`) and open registration can be locked.
- **X OAuth 2.0 PKCE + Encrypted Tokens:** Connect multiple X accounts with `offline.access`, `AES-256-GCM` encryption at rest (with AAD & key rotation), and single-flight automatic token refresh.
- **Composer & Live Preview:** Distraction-free thread composer with X v3 weighted character counting (`@postpost/shared`), live X thread preview, drafts, scheduling, and partial-thread failure recovery.
- **Atomic Background Scheduler:** Non-overlapping worker using PostgreSQL `FOR UPDATE SKIP LOCKED`, lease recovery, and X 24-hour vs transient rate-limit handling.
- **Remote MCP Server (`apps/mcp`):** Stateless Streamable HTTP `/mcp` authenticated via `X-API-Key` with scoped, revocable keys (`posts:read`, `posts:write`, `posts:delete`).

---

## Monorepo Layout

```text
PostPost/
├── apps/
│   ├── api/          # Bun + Hono + Drizzle ORM + PostgreSQL + Scheduler
│   ├── web/          # React 19 + Vite + Tailwind + TanStack Query/Router + Zustand
│   └── mcp/          # Remote Streamable HTTP MCP Server (@modelcontextprotocol/sdk)
├── packages/
│   └── shared/       # Shared Zod schemas, weighted tweet counter, enums, DTO types
├── docker/           # Dockerfiles, nginx reverse proxy template, docker-compose.yml
└── docs/designs/     # Architecture spec, DESIGN.md, and EGM review report
```

---

## Quick Start (Local Development)

### Prerequisites
- [Bun](https://bun.sh/) `>= 1.2`
- PostgreSQL `>= 15`
- X Developer App credentials (OAuth 2.0 Client ID & Client Secret)

### 1. Install & Configure
```sh
bun install
cp .env.example .env
```
Generate a 32-byte encryption key for `.env`:
```sh
echo "k1:$(openssl rand -base64 32)"
```
Set `DATABASE_URL`, `ENCRYPTION_KEY`, `X_CLIENT_ID`, and `X_CLIENT_SECRET` in `.env`.

### 2. Migrate & Run
```sh
bun run db:migrate

# Start API, MCP, and Web dev servers (in separate terminals)
bun run dev:api
bun run dev:mcp
bun run dev:web
```
Web UI runs at `http://localhost:5173` (proxying `/api` to `http://localhost:3000`), and the MCP endpoint runs at `http://localhost:3001/mcp`.

---

## Docker / Dokploy Deployment

Use `docker/docker-compose.yml`:
- **External PostgreSQL (e.g., Dokploy managed DB):** configure `.env` with `DATABASE_URL`, `API_PUBLIC_URL`, `WEB_ORIGIN`, `MCP_PUBLIC_URL`, `ENCRYPTION_KEY`, `X_CLIENT_ID`, `X_CLIENT_SECRET`, then run:
  ```sh
  docker compose -f docker/docker-compose.yml up -d --build
  ```
- **Bundled PostgreSQL:** add `--profile with-db`:
  ```sh
  docker compose -f docker/docker-compose.yml --profile with-db up -d --build
  ```

---

## Remote MCP Configuration (`X-API-Key`)

Create a scoped API key in the web UI under **MCP Keys** (`/mcp`), then point your MCP client to your deployed `/mcp` URL:

```json
{
  "mcpServers": {
    "postpost": {
      "url": "https://mcp.example.com/mcp",
      "headers": {
        "X-API-Key": "pp_live_your_key_here"
      }
    }
  }
}
```

Available tools: `list_connected_accounts`, `publish_post`, `schedule_post`, `list_posts`, `cancel_scheduled_post`, `delete_published_post`.

---

## Verification

```sh
bun run typecheck
bun test
```

---

## Roadmap (`TODO(x-paid-tier):` & Multi-Platform)

- Media upload (images/video) when X paid/v2 media access is enabled
- Mentions, replies, and engagement analytics sync
- Additional `SocialProvider` adapters (LinkedIn, Threads, Bluesky)
