# DESIGN.md — PostPostApp Design System

**Tone:** Editorial Workbench — calm, writing-first, utilitarian precision.  
**References:** Typefully (focused distraction-free composer + live preview), Cal.com & Linear (neutral surface hierarchy, crisp hairlines, fast keyboard workflow).  
**Language & Direction:** English (`LTR`).

---

## 1. Anti-AI-Slop Floor (Non-Negotiable Rules)

Every component and screen in `apps/web` MUST obey these constraints:

1. **Token-Only Styling:** Every color and font family MUST reference a semantic CSS variable declared in `:root` or `[data-theme="dark"]`. No hardcoded hex/rgb values in components.
2. **Zero Banned Gradients & Glassmorphism:** No purple/indigo/cyan gradients, no gradient text, no blurred translucent panels (`backdrop-filter`), no colored glowing borders or oversized drop shadows.
3. **Zero Decorative AI Tropes:** No sparkle (`✨`), magic wand, brain, or robot icons. No invented "AI-Powered", "Smart", or "Pro" badges. No fake KPI metric cards or placeholder charts.
4. **Zero Card-Inside-Card Nesting:** Achieve grouping with spacing and `1px` hairline borders (`--border-subtle`), not nested rounded boxes with shadows.
5. **Typography Discipline:** Ban `Inter`, `Roboto`, and `Arial`. Bundle `@fontsource/instrument-sans` (UI/editor) and `@fontsource/jetbrains-mono` (`tabular-nums` for counters, timestamps, handles, and API keys) locally—no external font CDN requests. Never use tracked uppercase eyebrow labels (`tracking-widest uppercase`).
6. **Native HTML Primitives First (No `shadcn/ui`):** Build lean Tailwind primitives in `apps/web/src/components/ui/` wrapping native browser controls: `<dialog>` for modals (built-in focus trap & Escape), `<select>` for account selection, and `<input type="datetime-local">` + quick preset chips for scheduling.
7. **CSS & Motion Hygiene:**
   - Never use `transition: all`. Transition only explicit properties (`background-color`, `border-color`, `color`, `opacity`, `transform`).
   - All micro-transitions `<= 150ms` (`cubic-bezier(0.16, 1, 0.3, 1)`), with `@media (prefers-reduced-motion: reduce)` disabling motion.
   - `overflow-x: clip` on `html` and `body` (never `100vw`).
   - Instant `:focus-visible` `2px` outline (`--accent-signal`, `outline-offset: 2px`) on every interactive element.
8. **Micro-Craft Rules:**
   - **Concentric Border Radius:** `outerRadius = innerRadius + padding` (`4px` chips/badges, `8px` controls/inputs, `12px` panels/modals, `9999px` strictly for avatars and status dots).
   - **Tactile Press:** Primary/secondary buttons use `active:scale-[0.96]` (never below `0.95`).
   - **Icons:** Single library (`lucide-react`), `1.5px` stroke weight beside regular (`400`) text, `currentColor` only.
   - **Hit Targets:** Minimum `40x40px` interactive target on desktop (`44x44px` on touch).
   - **Text Wrapping & Smoothing:** `-webkit-font-smoothing: antialiased`, `text-wrap: balance` on headings, `text-wrap: pretty` on prose.

---

## 2. Color Tokens & Pre-Hydration Theme

```css
:root {
  /* Surfaces */
  --bg-canvas: #F8F7F4;
  --bg-surface: #FFFFFF;
  --bg-subtle: #F1EFEA;
  --bg-hover: #EAE7E0;

  /* Text */
  --text-primary: #141413;
  --text-secondary: #5C5B57;
  --text-muted: #8A8882;
  --text-inverse: #FFFFFF;

  /* Borders */
  --border-subtle: #E6E3DC;
  --border-strong: #CEC9BE;

  /* Actions */
  --accent-primary: #141413;
  --accent-primary-hover: #2C2C2A;
  --accent-signal: #2563EB;
  --accent-signal-soft: rgba(37, 99, 235, 0.10);

  /* Semantic Status */
  --status-published: #15803D;
  --status-published-soft: rgba(21, 128, 61, 0.10);
  --status-scheduled: #2563EB;
  --status-scheduled-soft: rgba(37, 99, 235, 0.10);
  --status-failed: #B91C1C;
  --status-failed-soft: rgba(185, 28, 18, 0.10);
  --status-warning: #B45309;
  --status-draft: #6B6963;
  --status-draft-soft: rgba(107, 105, 99, 0.12);

  /* Typography */
  --font-sans: "Instrument Sans", system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;

  /* Elevation */
  --shadow-popover: 0 8px 24px rgba(20, 20, 19, 0.08), 0 0 0 1px var(--border-subtle);

  /* Radii */
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
}

[data-theme="dark"] {
  --bg-canvas: #0C0D0F;
  --bg-surface: #131518;
  --bg-subtle: #1A1D21;
  --bg-hover: #22262B;

  --text-primary: #EDEDEB;
  --text-secondary: #A1A4AA;
  --text-muted: #6E727A;
  --text-inverse: #0C0D0F;

  --border-subtle: rgba(255, 255, 255, 0.08);
  --border-strong: rgba(255, 255, 255, 0.16);

  --accent-primary: #F5F5F3;
  --accent-primary-hover: #DCDCD8;
  --accent-signal: #4F8CFF;
  --accent-signal-soft: rgba(79, 140, 255, 0.14);

  --status-published: #34D399;
  --status-published-soft: rgba(52, 211, 153, 0.12);
  --status-scheduled: #60A5FA;
  --status-scheduled-soft: rgba(96, 165, 250, 0.14);
  --status-failed: #F87171;
  --status-failed-soft: rgba(248, 113, 113, 0.14);
  --status-warning: #FBBF24;
  --status-draft: #9CA3AF;
  --status-draft-soft: rgba(156, 163, 175, 0.14);

  --shadow-popover: 0 12px 32px rgba(0, 0, 0, 0.45), 0 0 0 1px var(--border-strong);
}
```

- **Zero Flash of Wrong Theme:** `index.html` includes a minimal synchronous inline `<script>` reading `localStorage.getItem('pp-theme')` (`system | light | dark`) and applying `data-theme="dark"` on `<html>` before React mounts.

---

## 3. Typography & Spacing Scale

| Role | Font | Size / Line-Height | Weight | Tracking |
| :--- | :--- | :--- | :--- | :--- |
| Page Title | `--font-sans` | `20px / 28px` | `600` | `-0.02em` |
| Section Heading | `--font-sans` | `15px / 22px` | `600` | `-0.01em` |
| Composer Body | `--font-sans` | `16px / 26px` (`1.625`) | `400` | `0` |
| UI Label / Table Cell | `--font-sans` | `14px / 20px` | `400 / 500` | `0` |
| Secondary Meta | `--font-sans` | `13px / 18px` | `400` | `0` |
| Counters / Keys / Handles | `--font-mono` | `12px / 16px` (`tabular-nums`) | `400 / 500` | `0` |

**Spacing Grid:** Strictly `4px` base (`4, 8, 12, 16, 24, 32, 48, 64`).

---

## 4. App Shell, Routing & Auth Guards

```text
+------------------+--------------------------------------------------------+
| PostPost         |                                                        |
|                  |                                                        |
| > Compose        |                  ACTIVE ROUTE VIEW                     |
|   Queue          |           (capped max-w-[1200px], centered)            |
|   Accounts       |                                                        |
|   MCP Keys       |                                                        |
|                  |                                                        |
| [Theme: Auto/L/D]|                                                        |
| [User Menu]      |                                                        |
+------------------+--------------------------------------------------------+
```

- **Sidebar:** `220px` fixed width on desktop (`>= 1024px`), collapsible drawer on mobile (`< 1024px`).
- **Zen Mode (`Cmd/Ctrl + Shift + F`):** Hides the sidebar on `/` so only the writing canvas and preview remain.
- **`[User Menu]`:** Compact native `<dialog>` / popover with `Change Password` (modal calling `POST /api/v1/auth/change-password`) and `Log Out`.
- **Auth Route Guards:**
  - Protected routes (`/`, `/queue`, `/accounts`, `/mcp`) redirect unauthenticated visitors to `/login?redirect=<encodedPath>`.
  - Authenticated visitors accessing `/login` or `/register` redirect to `/`.

---

## 5. Core Screen Blueprints

### Screen 1: Composer (`/`)
Writing-first asymmetrical layout (`58%` Composer / `42%` Live Preview on desktop; `Write | Preview` toggle on `< 1024px`). Live Preview inherits the active application theme.

```text
+-----------------------------------+---------------------------------------+
| Account: [<select> @handle v]     |  Live X Preview                       |
|                       [Zen ⌘⇧F]   |                                       |
+-----------------------------------+---------------------------------------+
|                                   |  +---------------------------------+  |
|  o  Tweet 1            [Up][Dn][x]|  | (A) Display Name  @handle · now |  |
|  |  Write your post...            |  |  |  Your tweet text renders     |  |
|  |  (borderless auto-grow input)  |  |  |  here with authentic line   |  |
|  |                      142 / 280 |  |  |  breaks and thread wire.    |  |
|  |                                |  +---------------------------------+  |
|  o  Tweet 2            [Up][Dn][x]|  |  (A) Display Name  @handle · now |  |
|     Second tweet in thread...     |  |     Second tweet preview...     |  |
|                         64 / 280  |  +---------------------------------+  |
|                                   |                                       |
|  [+ Add to thread  ⌘↵]            |                                       |
+-----------------------------------+---------------------------------------+
|  [Save Draft]    [datetime-local + presets]    [Publish Now  ⌘⇧P]         |
+---------------------------------------------------------------------------+
```

**States & Rules:**
- **No Connected Account:** Top inline banner (`Connect an X account to publish or schedule` + link to `/accounts`). Drafting and `[Save Draft]` remain enabled (`socialAccountId: null`).
- **Character Counter:** Powered by `@postpost/shared` X v3 weighted counter (`getWeightedTweetLength`, `JetBrains Mono`, `tabular-nums`): muted (`0–240`), amber (`241–280`), red (`> 280`, disables Schedule & Publish).
- **Thread Controls:** `[Up][Dn][x]` appear on every item whenever `items.length > 1`.
- **Edit Mode (`/?edit=<postId>`):**
  - If editing a `scheduled` post: footer primary save action becomes `[Save Changes]` (keeps `scheduled` status and updated `scheduledAt`), alongside `[Unschedule to Draft]` and `[Publish Now]`.
  - If editing a `failed` post with partial success (`externalPostId !== null` on earlier items): published items render with a `Published` lock badge and read-only textarea; only unpublished trailing items are editable/removable.
- **Loading / Error:** Skeleton placeholder while fetching `?edit=<postId>`; `sonner` toast on mutations.

### Screen 2: Queue & Posts (`/queue`)
Scannable list formatted in the user's **local browser timezone** (API remains UTC).

```text
+---------------------------------------------------------------------------+
| Queue & Posts                   [Account: All v]        [+ New Post]      |
| [Scheduled (4)]  [Drafts (2)]  [Published (18)]  [Failed (1)]             |
+---------------------------------------------------------------------------+
| TOMORROW, DEC 12                                                          |
| 09:00   @handle   "Launching PostPostApp v0.1..."   [3]  [Edit] [Cancel]  |
| 14:30   @handle   "Why we chose Bun + Drizzle..."   [1]  [Edit] [Cancel]  |
+---------------------------------------------------------------------------+
|                                             [Prev]  Page 1 of 2   [Next]  |
+---------------------------------------------------------------------------+
```

**States & Rules:**
- **Tab Counts:** Driven by `counts` field returned by `GET /api/v1/posts`.
- **Filters & Pagination:** Native `<select>` account filter (`All Accounts` + connected accounts) and Prev/Next pagination controls synced with Zod-validated URL search params (`?status=scheduled&accountId=&page=1`).
- **Scheduled Row Actions:** `[Edit]` opens `/?edit=<id>`; `[Cancel]` calls `POST /api/v1/posts/:id/cancel` (moves post back to `Drafts`).
- **Drafts Row Actions:** `[Edit]` opens `/?edit=<id>`; `[Delete]` soft-deletes draft after confirmation `<dialog>`. (Drafts without an account display `No account` in `--text-muted`.)
- **Failed Row Actions:** Inline `--status-failed` reason + `[Retry]` (`POST /:id/publish`) + `[Edit]` + `[Delete]` (`?deleteRemote=true` confirmation if partial tweets exist).
- **Published Row Actions:** External tweet link (`x.com/<user>/status/<id>`) + `[Delete]` (native `<dialog>` confirming `?deleteRemote=true` removal from X).
- **Empty / Loading / Error:** 1-line empty state + `Compose a post` link; 4-row table skeleton; error banner with `Retry`.

### Screen 3: Accounts (`/accounts`)
```text
+---------------------------------------------------------------------------+
| Connected Accounts                                 [+ Connect X Account]  |
+---------------------------------------------------------------------------+
| (A)  Alex Rivera (@handle) · X Free Tier    [Active]          [Disconnect]  |
|      Connected Dec 11 · Scopes: tweet.read, tweet.write, offline.access   |
+---------------------------------------------------------------------------+
| Note: Phase 1 supports posting, threads, scheduling, and deletion on X    |
| Free Tier. Media upload and analytics require a paid X API tier.          |
+---------------------------------------------------------------------------+
```

- **Expired / Revoked Status:** Red/amber pill (`Reconnect Required`) + `[Reconnect X]` button triggering OAuth upsert.
- **Disconnect `<dialog>`:** Warns that scheduled posts for this account will return to `Drafts`.
- **OAuth Callback Feedback:** Reads `?connected=x` or `?error=...` search params, fires `sonner` toast, and cleans URL params.

### Screen 4: MCP & API Keys (`/mcp`)
```text
+---------------------------------------------------------------------------+
| Remote MCP & API Keys                                 [+ Create API Key]  |
+---------------------------------------------------------------------------+
| Endpoint:  https://mcp.example.com/mcp                         [Copy URL] |
|                                                                           |
| Client Config (Streamable HTTP)                                  [Copy]   |
| {                                                                         |
|   "mcpServers": {                                                         |
|     "postpost": {                                                         |
|       "url": "https://mcp.example.com/mcp",                               |
|       "headers": { "X-API-Key": "YOUR_API_KEY" }                   |
|     }                                                                     |
|   }                                                                       |
| }                                                                         |
+---------------------------------------------------------------------------+
| Active Keys                                                               |
| Name             Prefix         Scopes          Last Used     Action      |
| Cursor MacBook   pp_live_9f3a   read,write,del  2 mins ago    [Revoke]    |
+---------------------------------------------------------------------------+
| Available MCP Tools (6)                                                   |
| list_connected_accounts · publish_post · schedule_post · list_posts       |
| cancel_scheduled_post · delete_published_post                             |
+---------------------------------------------------------------------------+
```

- **Endpoint URL:** Populated from `GET /api/v1/auth/config` (`mcpPublicUrl`).
- **Create Key `<dialog>`:** Requires `name` (`1..64` chars) and scope checkboxes (`posts:read`, `posts:write`, `posts:delete`). On submit, reveals the raw `pp_live_...` secret **once** with `Copy Key`.
- **Revoked Keys:** Soft-deleted keys disappear immediately from `Active Keys` after `<dialog>` confirmation.
- **Empty State:** Single-line hint (`No API keys yet. Create one to connect your AI assistant via MCP.`).

### Screen 5: Auth (`/login`, `/register`)
- Centered `380px` form container on `--bg-canvas` with `1px` `--border-subtle` surface (`12px` radius).
- Reads `GET /api/v1/auth/config` first:
  - `self-hosted` + `hasOwner === false`: shows `"Create Owner Account"` (plus `"Setup Token"` input if `setupTokenRequired === true`).
  - `registrationOpen === false`: hides `"Create account"` link and redirects `/register` -> `/login`.

---

## 6. Keyboard Shortcuts

| Shortcut | Context | Action |
| :--- | :--- | :--- |
| `Cmd/Ctrl + Enter` | Composer textarea | Add new thread item below current item |
| `Cmd/Ctrl + Shift + P` | Composer | Publish now (prompts confirmation `<dialog>` when thread has `> 1` tweet; publishes directly for single tweet) |
| `Cmd/Ctrl + S` | Composer | Save draft (`e.preventDefault()`) |
| `Cmd/Ctrl + Shift + F` | Composer | Toggle Zen Mode (hide sidebar) |
