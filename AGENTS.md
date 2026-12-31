<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

# Bechedaw client

Single-package Next.js 16 (App Router) app — no monorepo/workspaces. Stack: React 19, Tailwind CSS v4, HeroUI v3, `motion` v15 + lucide-react, Better Auth with MongoDB.

## Commands

- `npm run dev` — dev server (Turbopack is the default; no flag needed)
- `npm run lint` — ESLint flat config (`eslint-config-next`); does **not** typecheck
- `npx tsc --noEmit` — typecheck (there is no npm script for it)
- `npm run build` — production build
- Verification order: `npm run lint` → `npx tsc --noEmit` → `npm run build`
- **No test runner is installed** — don't invent test commands or create test files.

## Structure (source root is `src/`, alias `@/*` → `./src/*`)

- `src/lib/auth.ts` — Better Auth server config: MongoDB adapter, email+password, Google social login, custom `role` field
- `src/lib/auth-client.ts` — `createAuthClient` for browser code
- `src/lib/mongodb.ts` — shared MongoClient + `getDatabase()`; reads `MONGODB_URI`/`MONGODB_DB_NAME` from `.env` (database `Bechedaw`, shared with `bechedaw-server`)
- `src/app/api/auth/[...all]/route.ts` — the only API route; every Better Auth endpoint flows through it (never add sibling auth routes)
- `src/app/globals.css` — Tailwind v4 is CSS-first: `@import "tailwindcss"` and there is **no** `tailwind.config.*`. Also imports `@heroui/styles` and defines brand CSS variables (`--primary`, `--secondary`, `--background`, …) — use these instead of hardcoded colors.

## Gotchas

- `next.config.ts` intentionally enables `experimental.agentFeedback` and `reactCompiler`; CSS is routed through the `@tailwindcss/turbopack` loader rule. Leave these on.
- `next/image` remote host allowlist is only `images.unsplash.com`. Any other remote image hostname must be added to `images.remotePatterns` or it fails.
- MongoDB access is **env-based**: `src/lib/mongodb.ts` reads `MONGODB_URI` + `MONGODB_DB_NAME` (default `Bechedaw`) and `src/lib/auth.ts` binds Better Auth to it — same database as `bechedaw-server`. There is no hardcoded connection string.
- Env: gitignored `.env` at repo root; a tracked `.env.example` documents every key. Keys: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `baseURL`, `MONGODB_URI`, `MONGODB_DB_NAME` (default `Bechedaw`, must match the server), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, plus one `NEXT_PUBLIC_*_API_URL` per backend endpoint. Google login needs real credentials; `auth-client.ts` reads the lowercase `baseURL` key.
- Better Auth's registered `role` values are `["user", "seller", "admin"]` (`src/lib/auth.ts`). **Legacy accounts in the DB still carry `customer` and `vendor ` (with trailing space)** — readers normalize at read time (`normalizeRole()` in navbar/dashboard code). Never rewrite existing role documents; confirm with the user before changing role values.
- **Password recovery has no email/OTP provider** — it is admin-reviewed: `/forgot-password` files a request (`POST /requestPasswordReset`, generic response), an admin approves it at `/dashboard/password-resets` and receives a one-time 60-minute reset code in the response (shown once — never stored or re-displayed), and the user redeems it at `/reset-password` (`POST /resetPassword`). Never invent an email/OTP flow client-side. Signed-in password change lives in `src/components/dashboard/ChangePassword.tsx` (`authClient.changePassword`, revokes other sessions) on the profile page.
- **ApiError carries machine-readable codes**: `src/lib/menu-api.ts` `ApiError` has optional `code` + `data` parsed from the server error body. The free-listing limit is `403` + `code: "LISTING_LIMIT_REACHED"` (+ `data.used/limit/remaining`) — `/dashboard/listings/new` shows the slot counter from `sellerDashboardStats.freeSlots` and opens the Premium dialog on it. Free = 3 listings in `pending|approved|sold|inactive` (rejected frees a slot, premium unlimited); the server is the enforcer.
- **Order fulfilment**: payment sets `confirmed`; the owning seller moves `confirmed→preparing→shipped` (seller-orders page) and the buyer alone marks `shipped→delivered` (orders page). Sellers never set `delivered`. `preparing` is a real `OrderStatus` — keep `StatusBadge`, both orders pages' filters, and the overviews in sync.
- **Reviews are split**: `type: "product" | "seller"` per delivered order (one of each, unique server-side). Buyers get two buttons on `/dashboard/orders`; sellers reply at `/dashboard/reviews` (`PATCH /replyReview/:id`, seller reviews only); listing pages show product reviews and seller reviews in separate sections (`SellerReviews.tsx`).
- **Analytics** (`/dashboard/analytics`, all roles): Recharts (the only chart lib — do not add another) with role views from `/getMarketplaceAnalytics`, `/getSellerAnalytics`, `/getBuyerAnalytics`. Shared chart kit: `src/components/analytics/chart-kit.tsx`. **Page-view tracking**: `PageViewTracker` in the root layout (public pages only, `localStorage` visitorId, 30-min per-path dedupe in `sessionStorage`, `/listing/<24hex>` sends `listingId`).
- **Website feedback popup** (`src/components/feedback/WebsiteFeedbackPrompt.tsx`, mounted in `DashboardShell`): 5-star site rating, completely separate from product/seller reviews. 7-day cooldown enforced both locally (`localStorage`) and server-side (429); admins read results at `/dashboard/feedback`.
- **Assistant** (`ChatbotWidget.tsx`): bilingual (Bangla/Banglish/English) — sends the last 10 turns as `history` to `POST /chat`, takes suggested questions + languages from `GET /assistantStatus`, typing dots + inline error/retry. The Gemini key is server-only; never use `NEXT_PUBLIC_GEMINI_API_KEY` from the client.
- **Animations**: shared primitives in `src/components/shared/motion-primitives.tsx` (Magnetic, VelocityTilt, LiquidHeart, SquashToggle, GlidingPill, SkeletonHandoff, ProgressButton, HoldToConfirm) — all respect `prefers-reduced-motion`; Magnetic/Tilt require a fine pointer. Destructive `ConfirmDialog` actions require press-and-hold (pointer or held Enter/Space). Dropdown popups are origin-aware (`transformOrigin` at the trigger corner).
- `disine.pdf` in the repo root (gitignored) is the visual design reference for the site.
- Homepage (`src/app/page.tsx`) is the real landing page (hero, categories, featured listings, how-it-works, about).
- Animation work: Motion skills live in `.opencode/skills/motion*` (also `.claude/`, `.copilot/`) and a remote Motion MCP is configured in `opencode.jsonc`. Prefer them over hand-rolled animation code.
- The `nextjs-agent-*` comment blocks above are machine-managed by `next dev` — don't edit or delete them; commit them with your work.
- Repo root is this directory; there are no CI workflows (`.github/` does not exist).
