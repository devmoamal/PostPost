# DESIGN.md — PostPost

**Aesthetic:** Linear Obsidian Frame + Inset Canvas (Dark default + Light mode) paired with **Platform-Native Post Components**.  
**UI Primitives:** Custom accessible Tailwind CSS components under `apps/web/src/components/ui/` and `apps/web/src/components/platforms/`. Zero `shadcn/ui`.

---

## 1. Design Tokens (`apps/web/src/styles/tokens.css`)

- **Palette:** Perceptually uniform OKLCH neutrals for workspace chrome (`--bg-frame`, `--bg-inset`, `--bg-surface`, `--border-hairline`) and dedicated platform-native tokens (`--x-bg`, `--x-border`, `--x-text`, `--x-muted`, `--x-blue: #1D9BF0`).
- **Typography:**
  - Workspace UI: `Instrument Sans` (400 / 500 / 600, bundled locally via `@fontsource/instrument-sans`).
  - Code, keys & endpoints: `JetBrains Mono` (bundled locally via `@fontsource/jetbrains-mono`), tabular numbers for timestamps and counts.
  - Platform-Native X posts: Native system UI stack matching X (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`, `15px / 20px`).
- **Strict 4px spacing scale** and **concentric radii** (`4px` → `6px` → `8px` → `12px` inset canvas → `16px` native X card).

---

## 2. Shell & Navigation (`apps/web/src/components/layout/`)

- **Linear Frame + Inset Canvas:** `216px` sidebar on `--bg-frame` beside a rounded (`12px`) `--bg-inset` workspace canvas.
- **Animated Sidebar Toggle (`Cmd/Ctrl+B`):** Synchronized `240ms cubic-bezier(0.22, 1, 0.36, 1)` GPU `transform` slide-out on the sidebar + WAAPI `insetInlineStart` expansion on the inset canvas (`inert` applied when collapsed; respects `prefers-reduced-motion`).
- **Top Header (`48px`):**
  - Left: Sidebar toggle icon (`PanelLeft` with subtle divider micro-motion) + view title.
  - Right: Compact `𝕏 @handle ⌄` account switcher (only `active` accounts clickable; expired accounts disabled; `Manage accounts…` footer link) beside a single-icon Sun/Moon Dark/Light toggle.

---

## 3. Core Views

1. **Compose (`/`):**
   - Pure floating **Platform-Native X Thread Composer** (`max-w-[600px]`) — no split form chrome or redundant sidebars.
   - Real-time `#1D9BF0` URL / `@mention` / `#hashtag` highlighting, `2px` thread connector, hover-only reorder/remove micro-controls, locked `Published` state on partially-published threads, X circular 280-char SVG ring, `+` add-tweet circle, Schedule popover (`In 2 hours`, `Tomorrow 9:00`, custom datetime), Save Draft icon (`Cmd/Ctrl+S`), disabled Media icon (X Free Tier), and pill CTA (`Post` / `Post all` / `Schedule`).
2. **Queue (`/queue`):**
   - Full-bleed **Linear List** (default, grouped by status with crisp status icons, `𝕏` glyph, single-line text, thread count chip, compact avatar, and flush right-aligned timestamps swapping to hover action icons) + **7-Day Schedule Calendar** (`List | Calendar` toggle or `V` shortcut, hover `+` to schedule on a day).
   - **Slide-Over Platform-Native X Inspector Drawer:** Clicking any row or calendar block opens a right drawer rendering the authentic `XPostCard` (engagement icons shown **only** on `published` posts), inline error + `Retry` banner on `failed` posts, and a compact metadata property grid (`Esc` to close).
3. **Accounts (`/accounts`):**
   - Linear settings group for **X** with `𝕏` header icon, avatar corner `𝕏` badges, `Active` / `Expired` status, and icon-only Reconnect / Disconnect actions.
   - **More platforms** group below listing **Instagram**, **Threads**, and **Facebook** with monochrome brand icons and `Soon` pills.
4. **MCP Keys (`/mcp`):**
   - Unified **Streamable HTTP** endpoint + `X-API-Key` JSON config card with icon-only Copy buttons (`✓` feedback).
   - Clean Linear **API keys** rounded table card (`Name`, recessed mono `Key` prefix, short `Scopes`, `Last used`, and icon-only Trash revoke button). Zero MCP tools wall clutter.

---

## 4. Multi-Platform Component Boundary

Platform-specific rendering lives in `apps/web/src/components/platforms/` (`PlatformIcons.tsx`, `XPostCard.tsx`). Adding Instagram, Threads, or Facebook requires adding only its native post component alongside `XPostCard` without changing workspace chrome.
