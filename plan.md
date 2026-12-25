# plan.md — Cross-Device & Web Display / Control Audit & Remediation

## 1. Task Objective & Scope

Review the **Gunpla 格價 (`hobbyland`)** application across all pages (`DashboardPage`, `PbandaiPage`, `ImportPage`, and the global `ServerSettings` dialog + header controls) and ensure every page displays and can be controlled reliably on:

- **Desktop web browsers** (1280px–1920px+, mouse & keyboard)
- **Tablets / iPad** (641px–1024px, portrait & landscape, touch & pointer)
- **Mobile web browsers** (320px–640px, iPhone / Android, portrait & landscape, dynamic browser chrome)
- **Native mobile WebViews** (Capacitor iOS `WKWebView` & Android `WebView` with notches, Dynamic Island, gesture bars, and landscape cutouts)

### Functional Boundaries
- **In scope**: frontend layout/CSS, safe-area insets, modal/portal clipping fixes, progressive-scroll container bug, sticky table column/horizontal touch scroll, touch target sizing (≥ 44px), iOS input auto-zoom prevention (≥ 16px on small screens), accessibility/keyboard navigation (`aria-*`, `Escape`, focus management, `type="button"`), mobile background scroll performance (`100dvh`, `background-attachment`), unit tests, and verification via `pnpm build && pnpm test`.
- **Out of scope**: backend API schema changes, database schema changes, authentication/login flows (this app is currently an unauthenticated local/LAN price-comparison dashboard), new pages or features, or scraping logic changes.

---

## 2. Architecture & Technical Decisions

- **Existing stack (preserved)**: React + TypeScript + Vite (`frontend`), React Query for server state, plain modular CSS (`frontend/src/styles/`), Express + `node:sqlite` (`backend`), Capacitor iOS/Android shell (`mobile`).
- **No new dependencies**: keep changes pure CSS + minimal React (`createPortal` from `react-dom`, `useRef`/`useEffect` for Escape/focus & scroll container root).
- **Strict layering & TS rules**: respect `strict`, `noUncheckedIndexedAccess`, and `exactOptionalPropertyTypes` across all edits.
- **Key technical decisions**:
  1. **Portal for `ServerSettings` dialog**: `.app-header` uses `clip-path: var(--clip-panel)`. On desktop/tablet, `position: absolute` dropdowns inside it are clipped invisible; on mobile, `clip-path` establishes a containing block/clip for `position: fixed` descendants. Render `.server-panel` (plus a backdrop) via `createPortal(..., document.body)` with `z-index > 950` (above scanlines at `900` and `FactionWipe` at `950`).
  2. **Scroll-root-aware `useProgressiveRows`**: pass an optional `rootRef?: RefObject<HTMLElement | null>` into `useProgressiveRows()` so `ComparisonTable` observes its sentinel inside `.table-wrapper` (`overflow: auto`), instead of the window viewport.
  3. **Safe-area CSS cascade fix**: put safe-area-aware `padding` rules inside `@media` overrides (or define CSS custom properties `--pad-x`, `--pad-bottom`) so mobile/tablet breakpoints never clobber `env(safe-area-inset-*)`.
  4. **Responsive `HeroBanner` stat grid**: 6 tiles total (`總 SKU` + 4 shops + `獨家合計`). Change desktop/tablet (`≥ 720px`) to `repeat(3, minmax(0, 1fr))` or `repeat(6, minmax(0, 1fr))` on wide screens (`≥ 1024px`) and clean `repeat(2, minmax(0, 1fr))` on phones without an orphan `grid-column: span 2` tile.
  5. **Mobile table usability**: keep the first column (`產品`) sticky left on narrow viewports with opaque background and right border/shadow divider, add `-webkit-overflow-scrolling: touch` + `overscroll-behavior-x: contain`, and ensure header intersection corner (`th:first-child`) has `z-index: 3`.

---

## 3. Audit Findings & Responsive / Mobile WebView Strategy

### Critical Issues Found
| # | File(s) | Issue | Affected Devices |
|---|---------|-------|-----------------|
| 1 | `frontend/src/styles/header.css:17`, `settings.css:7-16`, `responsive.css:133-143` | `.app-header` has `clip-path: var(--clip-panel)`, which **clips `.server-panel`** (both the desktop `position: absolute` dropdown and the mobile `position: fixed` bottom sheet). | Desktop, Tablet, Mobile, WebView |
| 2 | `frontend/src/styles/responsive.css:4-40` | `@media (min-width: 641px) and (max-width: 1024px)` and `@media (max-width: 640px)` use shorthand `padding: 0 ...` which **overwrites** `@supports (padding: env(safe-area-inset-top))` back to `0` top and fixed side/bottom padding. | iPhone / iPad (notch, Dynamic Island, home bar), Android edge-to-edge WebView |
| 3 | `frontend/src/hooks/useProgressiveRows.ts:23-39`, `ComparisonTable.tsx:104-157` | `IntersectionObserver` uses default `root: null` (viewport) while `sentinelRef` is inside `.table-wrapper` (`overflow: auto; max-height: ...`). Progressive loading of ~1.1k rows can stall or fail to fire when scrolling inside the table. | All devices |
| 4 | `frontend/src/styles/hero.css:352-396` | `HeroBanner` renders **6** stat tiles (`總 SKU`, 4 shops, `獨家合計`), but desktop grid is `repeat(5, minmax(0, 1fr))` (orphan 6th tile) and mobile puts `grid-column: span 2` on `stat-exclusive` (orphan 5th tile). | All devices |
| 5 | `frontend/src/components/ServerSettings.tsx` | Dialog has no backdrop, no close button, and no `Escape` key handler; on mobile the bottom sheet can cover the trigger button, trapping users. | All devices (esp. Mobile & keyboard) |

### Medium / Usability & Control Issues Found
| # | File(s) | Issue | Affected Devices |
|---|---------|-------|-----------------|
| 6 | `frontend/src/styles/toolbar.css`, `settings.css`, `import.css` | Inputs and `<select>` controls have `font-size < 16px` (`0.84rem`–`0.9rem`), which triggers forced viewport zoom on focus in iOS Safari / WKWebView. | iPhone, iPad, iOS WebView |
| 7 | `frontend/src/styles/responsive.css:123-130`, `toolbar.css`, `import.css`, `table.css` | `.search-bar`, `.shop-filter select`, `.scrape-btn`, `.series-stat-btn`, `.sort-btn`, `.import-form` controls, and `.price-link` are missing `min-height: 44px` touch-target guarantees on coarse/mobile viewports. | Mobile, Tablet |
| 8 | `frontend/src/styles/toolbar.css:36-78`, `responsive.css:67-73` | `.shop-filter` lacks `min-width: 0` (long `<option>` labels in `SeriesFilter` can force horizontal overflow on 320px–375px screens). `.search-bar` has `min-width: 200px` which can crowd wrapping rows on narrow phones. | Narrow phones (320px–375px) |
| 9 | `frontend/src/styles/table.css` | On narrow screens, scrolling `.table-wrapper` horizontally hides the product thumbnail and title (`產品` column is not sticky left). Missing `-webkit-overflow-scrolling: touch`. | Mobile, Tablet |
| 10 | `frontend/src/styles/base.css:18,34`, `responsive.css:76`, `table.css:5` | `background-attachment: fixed` causes repaint lag/glitches on iOS Safari & Android WebViews. `100vh` / `72vh` should pair with `dvh` fallbacks for dynamic mobile browser bars. `html` lacks `overflow-x: hidden`. | Mobile Web, iOS/Android WebView |
| 11 | `frontend/src/styles/toolbar.css:160-174`, `responsive.css:61-65` | When `.freshness` wraps onto multiple lines on mobile, `.freshness-item + .freshness-item` leaves stray `border-left` dividers at line starts. | Mobile, Tablet |
| 12 | `frontend/src/styles/pbandai.css:11-56` | On `≤ 640px`, `.pbandai-hero` `.pbandai-hero-text` needs `flex: 1; min-width: 0;` so long titles wrap instead of pushing underneath `.pbandai-mark`. | Mobile |
| 13 | `frontend/src/App.tsx:35-55` | `<nav>` lacks `aria-label="主導覽"`; nav buttons lack `type="button"` and `aria-current="page"`. | Keyboard / Screen reader / All |
| 14 | `frontend/src/styles/header.css`, `responsive.css:36-50` | On `320px–420px` widths, `.header-controls` wraps `FactionToggle` + `ServerSettings` + 3 `nav` buttons unevenly with tight gaps. | Narrow phones |

---

## 4. Authentication & Security Strategy

- **Current auth scope**: No user authentication / login exists in this repository today; it is a local/self-hosted Gunpla price-comparison dashboard.
- **No secrets or `.env` modified**: No credentials, API keys, or `.env` files are touched.
- **WebView security note**: `mobile/capacitor.config.ts` currently sets `android.allowMixedContent: true` and `Info.plist` sets `NSAllowsArbitraryLoadsInWebContent: true` to support documented LAN HTTP dev backends. Flagged as a known security trade-off; not altered in this layout/control task to avoid breaking local HTTP LAN workflows.
- **UI hardening**: `ServerSettings` dialog closes via backdrop/Escape/button cleanly and preserves existing URL normalization (`http:`/`https:` origin-only validation in `serverConfig.ts`).

---

## 5. Game & Technical Art Specification

Not applicable (this is a data-comparison web & Capacitor mobile app, not a 3D/physics game). Existing CSS faction themes (`data-faction="federation" | "zeon"`), SVG crests/art, and `prefers-reduced-motion` handling will be strictly preserved.

---

## 6. Step-by-Step Roadmap

1. **Fix `ServerSettings` portal & modal UX**
   - Update `frontend/src/components/ServerSettings.tsx` to render `.server-panel` + backdrop via `createPortal(..., document.body)` with `Escape` key closing, explicit `關閉` button, and focus management.
   - Update `frontend/src/styles/settings.css` and `responsive.css` for desktop centered/anchored modal or popover and mobile bottom sheet (`z-index: 1000` / backdrop `z-index: 990`), safe-area bottom padding, and `>= 44px` controls.
2. **Fix safe-area insets & responsive layout cascade**
   - Refactor `.app-shell` padding in `base.css` and `responsive.css` using `--shell-pad-x` / `--shell-pad-bottom` + `env(safe-area-inset-*)` so tablet/mobile media queries never zero out safe areas.
   - Add `html { overflow-x: hidden; }` and switch `background-attachment: fixed` on mobile (`@media (max-width: 1024px)` or coarse pointer) to `scroll`.
   - Use `dvh` with `vh` fallbacks for `min-height` and `.table-wrapper` `max-height`.
3. **Fix `HeroBanner` 6-tile grid & header/toolbar wrapping**
   - Adjust `.stat-grid` in `hero.css`: 2 columns × 3 rows on phones (remove orphan `span 2`), 3 columns × 2 rows on tablets (`≥ 720px`), 6 columns × 1 row on desktop (`≥ 1100px`).
   - Tighten `.header-controls` wrapping on `≤ 640px` and add `aria-label`, `type="button"`, and `aria-current="page"` in `App.tsx`.
   - Add `min-width: 0` to `.shop-filter` and `.pbandai-hero-text`, adjust `.search-bar` `min-width` on small screens, and clean up wrapped `.freshness-item` dividers.
4. **Fix `ComparisonTable` progressive scrolling & sticky column**
   - Add optional `rootRef` to `useProgressiveRows.ts` and pass `.table-wrapper`'s ref from `ComparisonTable.tsx`.
   - Add sticky first column (`title-head` / `title-cell`) with opaque surface background and subtle right divider shadow on narrow screens, plus `-webkit-overflow-scrolling: touch`.
   - Make `.series-stats` cleanly horizontally scrollable on `≤ 640px` so the table/gallery stays reachable above the fold.
5. **Enforce mobile touch targets (≥ 44px) & prevent iOS auto-zoom**
   - Set `font-size: 16px` on inputs/selects under `@media (max-width: 640px)` (or `@media (pointer: coarse)`).
   - Ensure all interactive buttons, tabs, selects, chips, file input, and scrape/submit buttons hit `min-height: 44px` on mobile.
6. **Update & add tests + full verification**
   - Add tests for `ServerSettings` (portal rendering, backdrop/Escape/close button), `useProgressiveRows` with `rootRef`, and `App` nav accessibility (`aria-current`).
   - Run `pnpm build && pnpm test`.
   - Note any Capacitor/mobile rebuild checks needed (`scripts/run-ios-simulator.sh` / `scripts/run-android-emulator.sh` remain ready to run if desired).

---

## 7. Risks & Mitigation

- **Risk**: `clip-path` or `z-index` interactions with `ServerSettings` portal and `FactionWipe` / scanlines (`z-index: 900`–`950`).
  - **Mitigation**: Mount backdrop at `z-index: 990` and panel at `z-index: 1000` directly in `document.body`, keeping `body::after` scanlines (`pointer-events: none`) behind it.
- **Risk**: Sticky first column on `ComparisonTable` showing transparent background during horizontal scroll or breaking `border-collapse`.
  - **Mitigation**: Table already uses `border-collapse: separate; border-spacing: 0;`. Apply solid `var(--surface-solid)` (or tinted row colors via solid `color-mix`) and `box-shadow: inset -1px 0 0 var(--border)` on sticky `.title-cell`, with `z-index: 1` for body cells and `z-index: 3` for `.title-head`.
- **Risk**: `IntersectionObserver` with `rootRef` in `jsdom` tests.
  - **Mitigation**: Preserve existing `typeof IntersectionObserver === 'undefined'` guard and unit-test with a small mock observer capturing `options.root`.
- **Risk**: Existing desktop tests or `HeroBanner` assertions breaking.
  - **Mitigation**: DOM order and `data-value` attributes in `HeroBanner` remain untouched; only CSS grid columns change. Existing tests verify DOM structure & accessibility roles.
- **Risk**: Visual regressions in either `federation` or `zeon` theme.
  - **Mitigation**: Reuse existing CSS custom properties (`--surface-solid`, `--border`, `--accent`, `--glow`, etc.) with zero hard-coded theme colors.

---

## 8. Phase 2 Addendum — Mobile Gallery-Only & 6-Hour Auto-Scrape

### Objective
1. **Mobile forces Gallery view (`圖鑑`)**: When a phone/mobile device is detected, abandon `ComparisonTable` completely, hide `ViewToggle`, and render `ComparisonGallery`.
2. **Automatic 6-hour update trigger**: On the backend server, automatically trigger `ScrapeService.start()` every 6 hours (`21,600,000 ms`) without requiring any open browser tab.

### Design Decisions
- **Frontend (`frontend/src/hooks/useIsMobile.ts`, `DashboardPage.tsx`)**:
  - New `useIsMobile()` hook subscribing to `window.matchMedia('(max-width: 640px), (hover: none) and (pointer: coarse) and (max-width: 932px)')`.
  - Covers portrait phones (`≤ 640px`) and landscape phones (coarse pointer, no hover, `≤ 932px`), while leaving tablets/desktops (`> 640px` or fine pointer) with the existing Table/Gallery toggle.
  - Safe fallback to `false` when `window.matchMedia` is unavailable (`jsdom` tests).
  - `DashboardPage` computes `activeView = isMobile ? 'gallery' : view`, hides `<ViewToggle />` when `isMobile === true`, and never mounts `<ComparisonTable />` on mobile.
- **Backend (`backend/src/config.ts`, `scrape.service.ts`, `index.ts`)**:
  - Add env config:
    - `AUTO_SCRAPE_ENABLED`: boolean default `true` (never auto-started when `NODE_ENV === 'test'`).
    - `AUTO_SCRAPE_INTERVAL_MS`: integer default `21600000` (6 hours, minimum `60000`).
  - Add `startScheduler(intervalMs)` / `stopScheduler()` to `ScrapeService`:
    - Uses `setInterval` with `timer.unref()` so it doesn't block clean shutdown.
    - Checks `this.state === 'running'` before triggering; logs and skips if a manual or previous job is still running (leaves manual `start()` throwing `409` unchanged for API callers).
    - Catches unexpected errors (e.g., missing script) and logs them without crashing the HTTP server.
  - Instantiate `ScrapeService` in `backend/src/index.ts`, pass it into `createApp()`, start the scheduler after `.listen()`, and call `stopScheduler()` on `SIGINT`/`SIGTERM`.

### Roadmap & Tests
1. Add `frontend/src/hooks/useIsMobile.ts` and update `DashboardPage.tsx`.
2. Update `backend/src/config.ts`, `backend/src/services/scrape.service.ts`, and `backend/src/index.ts`.
3. Add unit tests:
   - `frontend/tests/layout.test.tsx`: mobile `matchMedia` forces `ComparisonGallery` and hides `ViewToggle`.
   - `backend/tests/scrape.service.test.ts`: scheduler triggers every interval, skips overlapping runs, and stops cleanly on `stopScheduler()`.

---

## 9. Phase 3 — Admin Gunpla Alert / Latest Message Feature (`docs/update_hobby_message.md`)

### 9.1 Task Objective & Scope
Allow an administrator to publish and manage the **latest Gunpla message / alert** from a dedicated **Admin page** (`管理`), and automatically display that latest active alert prominently on the main **Dashboard page** (`格價表`) across **Web, iOS, and Android** (Capacitor WebView).

- **In scope**:
  - SQLite table `gunpla_alerts` (idempotent in `0000_init.sql`)
  - Backend REST API (`GET /api/alerts/latest`, `GET /api/alerts`, `POST /api/alerts`, `DELETE /api/alerts/:id`) following `routes → controllers → services → repositories`
  - Lightweight Admin token protection (`ADMIN_TOKEN` env var) on write endpoints (`POST` / `DELETE`) + optional secret `.env` encryption helper scripts if needed
  - New `AdminPage` (`管理`) accessible from the main navigation bar with form validation, severity selection (`info` / `warning` / `urgent`), live preview, alert history list, and clear/delete controls
  - New `GunplaAlertBanner` component displayed on `DashboardPage` (above `HeroBanner` / toolbar) with React Query caching, faction-aware HUD styling, mobile responsiveness (≥ 44px touch targets, ≥ 16px inputs), and dismiss-for-current-alert UX (resets automatically when a newer alert `id` is posted)
  - Unit tests for backend repository/API and frontend components/pages
- **Out of scope**:
  - Full multi-user accounts / OAuth login (Google/Apple Sign-In) — this app has no user table or session auth yet; noted as a future option if multi-admin roles are later required
  - Push notifications (APNs / FCM) or WebSocket live push (React Query refetch / `staleTime` keeps the banner fresh cleanly without new infrastructure)
  - Rich HTML/Markdown editing (plain text only, eliminating XSS risk)

### 9.2 Architecture & Technical Decisions
- **Database Schema (`backend/drizzle/0000_init.sql`)**:
  ```sql
  CREATE TABLE IF NOT EXISTS gunpla_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'urgent')),
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_gunpla_alerts_active_created
    ON gunpla_alerts(is_active, created_at DESC, id DESC);
  ```
- **Strict Layering**:
  - `backend/src/types/index.ts` — add `ALERT_SEVERITIES`, `AlertSeverity`, `GunplaAlert`, `CreateGunplaAlertInput`
  - `backend/src/repositories/alert.repository.ts` — the only layer with hand-written SQL (`create`, `findLatestActive`, `findRecent`, `deactivate`)
  - `backend/src/services/alert.service.ts` — thin orchestration layer (ISO timestamp creation, DTO mapping)
  - `backend/src/controllers/alert.controller.ts` — `zod` validation (`title`: 1–120 chars, `message`: 1–1000 chars, `severity`: enum), HTTP status codes (`200`, `201`, `400`, `401`, `404`, `503`)
  - `backend/src/middleware/admin-auth.middleware.ts` — constant-time `crypto.timingSafeEqual` check against `ADMIN_TOKEN`
  - `backend/src/routes/index.ts` — wire `/alerts` routes
- **API Contract** (matches existing `ApiResponse<T>` envelope):
  - `GET /api/alerts/latest` (public) → `{ code: 0, data: GunplaAlert | null, ... }`
  - `GET /api/alerts?limit=20` (admin-protected or public read — recommend admin-protected so history stays private) → `{ code: 0, data: GunplaAlert[], ... }`
  - `POST /api/alerts` (admin-protected, `X-Admin-Token` header) → body `{ title, message, severity }` → `201` with created `GunplaAlert`
  - `DELETE /api/alerts/:id` (admin-protected, `X-Admin-Token` header) → soft-deletes (`is_active = 0`) → `200` with `{ id, deleted: true }` (`404` if not found)
- **Frontend**:
  - `frontend/src/api/alert.api.ts` — `fetchLatestAlert()`, `fetchAlerts(token)`, `createAlert(input, token)`, `deleteAlert(id, token)`
  - `frontend/src/hooks/useGunplaAlert.ts` — React Query hook for `GET /api/alerts/latest` (`refetchOnWindowFocus: true`, `staleTime: 60_000`)
  - `frontend/src/components/GunplaAlertBanner.tsx` — displays latest active alert on `DashboardPage`, styled per severity (`info` / `warning` / `urgent`) and faction theme; dismiss stores `dismissedAlertId` in `localStorage` so when admin posts a *new* alert (new `id`), it reappears automatically
  - `frontend/src/pages/AdminPage.tsx` — clean form for admin token (session-only state or optional `sessionStorage` — **never** `localStorage` for admin secrets), title, message textarea, severity selector, live preview card using `GunplaAlertBanner`, submit button (invalidates `['alerts', 'latest']` and `['alerts']`), and recent alert list with delete button
  - `frontend/src/styles/alerts.css` — imported in `index.css`
  - `frontend/src/App.tsx` — add `admin` page tab (`管理`) to `<nav aria-label="主導覽">`; adjust mobile nav grid in `responsive.css` from 3 columns to 4 columns (or clean 2×2 grid on very narrow `< 380px` phones)

### 9.3 Responsive Layout & Mobile WebView Strategy
- **Banner (`GunplaAlertBanner`)**: wraps gracefully on 320px–1920px, clear left accent bar by severity, crisp timestamp (`zh-HK` locale), dismiss button ≥ 44×44px on mobile.
- **Admin Page (`AdminPage`)**: single-column card layout on mobile, comfortable `max-width: 680px` centered form on desktop/tablet; all inputs/textarea/select use `font-size: 16px` on `≤ 640px` (prevents iOS Safari/WKWebView auto-zoom) and `min-height: 44px`.
- **Header Nav (`App.tsx` + `responsive.css`)**: 4 tabs (`格價表`, `P-Bandai`, `匯入`, `管理`) arranged as a clean 2×2 grid on narrow phones (`≤ 420px`) or 4-column row (`421px–640px`) so every tab clears 44px height with zero truncation.

### 9.4 Authentication & Security Strategy
- **Admin write gate**: `ADMIN_TOKEN` env var in `backend/src/config.ts` (optional string in schema).
  - If `ADMIN_TOKEN` is **not set**, write endpoints (`POST /api/alerts`, `DELETE /api/alerts/:id`, and `GET /api/alerts`) fail closed with `503 Service Unavailable` (`ADMIN_TOKEN not configured`) so the public site (`https://jackstudio.app`) is never accidentally left wide open.
  - Token comparison uses `crypto.timingSafeEqual` on SHA-256 digests (avoids timing side-channels and unequal-length throws).
  - Frontend stores the entered token in React state (or `sessionStorage` only during the tab session) — never hardcoded in source or committed to git.
- **XSS Prevention**: render `title` and `message` as plain React text nodes (no `dangerouslySetInnerHTML`), plus strict `zod` length limits.
- **Secret Protection**: document `ADMIN_TOKEN` in `.env.example` (placeholder only, never real secret). Optionally pair with `.env` encryption/decryption CLI scripts (`encrypt_env.py` / `decrypt_env.py` using PBKDF2 + AES-256-GCM) if desired.

### 9.5 Step-by-Step Roadmap
1. **Backend schema & types**: add `gunpla_alerts` table + index to `backend/drizzle/0000_init.sql`; add `AlertSeverity` & `GunplaAlert` types to `backend/src/types/index.ts`; add `ADMIN_TOKEN` to `backend/src/config.ts` and `.env.example`.
2. **Backend layers**: implement `alert.repository.ts`, `alert.service.ts`, `alert.controller.ts`, `admin-auth.middleware.ts`; wire routes in `backend/src/routes/index.ts` and `backend/src/app.ts` / `backend/src/index.ts`.
3. **Frontend API & hooks**: add `frontend/src/types/index.ts` types, `frontend/src/api/alert.api.ts`, and `frontend/src/hooks/useGunplaAlert.ts`.
4. **Frontend UI & styles**: create `GunplaAlertBanner.tsx`, `AdminPage.tsx`, and `frontend/src/styles/alerts.css`; mount banner in `DashboardPage.tsx`; add `管理` nav item in `App.tsx`; update `responsive.css` for 4-tab mobile nav and ≥ 44px / 16px controls.
5. **Automated tests**:
   - `backend/tests/alert.api.test.ts` (public latest fetch, `503` when `ADMIN_TOKEN` unset, `401` on bad token, `201` create + latest updates, `400` validation errors, `DELETE` soft-delete hides from latest, `404` missing id)
   - `frontend/tests/alert.test.tsx` (`GunplaAlertBanner` renders severity/text, dismiss persists per alert ID and reappears for newer ID, `AdminPage` validation/submit/delete + query invalidation)
6. **Build, deploy & verify**: rebuild Docker stack (`./scripts/docker-deploy.sh --build`), run backend/frontend test suites, verify mobile & desktop layout.

### 9.6 Risks & Mitigation
- **Risk**: Accidentally exposing unauthenticated admin writes on `https://jackstudio.app`.
  - **Mitigation**: Fail closed (`503`) whenever `ADMIN_TOKEN` is missing, and use constant-time comparison when set.
- **Risk**: Existing SQLite databases (`data/hobbyland.db`) don't have `gunpla_alerts`.
  - **Mitigation**: `CREATE TABLE IF NOT EXISTS` in `0000_init.sql` runs idempotently on every server boot.
- **Risk**: Dismissed alert hides future urgent updates.
  - **Mitigation**: Store `dismissedAlertId` (specific numeric `id`), not a boolean flag, so any newly posted alert immediately displays.
- **Risk**: 4 nav tabs crowding on 320px–375px iPhone SE screens.
  - **Mitigation**: Use 2×2 grid on `≤ 420px`, 4-column row on `421px–640px`, keeping every button ≥ 44px tall.
- **Risk**: Docker image lacks `ADMIN_TOKEN` pass-through.
  - **Mitigation**: Verify `docker-compose.yml` passes `ADMIN_TOKEN` from `.env` into the `app` service before deploying.


