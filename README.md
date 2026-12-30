<div align="center">

# 🛍️ Bechedaw.com — Client

**Community Buy & Sell Marketplace for Pre-Owned Goods.**

The Next.js frontend for Bechedaw: public marketplace browsing, buyer & seller dashboards with listing moderation, Stripe checkout, and the Gemini-powered Bechedaw Assistant.

[![Server Repo](https://img.shields.io/badge/Backend-Bechedaw%20Server-166534?style=for-the-badge&logo=github&logoColor=white)](https://github.com/montasir132/PizzaHub-Server)
[![Client Repo](https://img.shields.io/badge/Frontend-GitHub-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/montasir132/PizzaHub)

</div>

---

## 📌 Overview

Bechedaw.com is a community marketplace where people sell pre-owned goods and buyers purchase them safely:

- **Public site** — home, marketplace browse (search / category / condition / location / price / sort / pagination), listing detail with reviews & wishlist, become-a-seller, about, contact, FAQ, legal pages.
- **Buyer dashboard** — orders (cancel, confirm delivery, review), wishlist, reviews, profile.
- **Seller dashboard** — listing CRUD (every new listing enters **admin moderation**), order fulfilment, seller application (business info + ID document), profile, legacy premium subscription.
- **Admin dashboard** — listing moderation, all orders + refunds, seller applications (approve/reject with the ID document), users (block/promote/suspend), marketplace payments, categories, reviews, aggregation analytics.
- **Bechedaw Assistant** — a floating chat widget backed by `POST /chat` (Gemini when `GEMINI_API_KEY` is set on the server, local grounded engine otherwise).

The client is fully separated from the server: **one `NEXT_PUBLIC_*_API_URL` per endpoint** in `.env`, no proxy/rewrite.

---

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| Framework | Next.js 16 (App Router), React 19 |
| Styling | Tailwind CSS v4 (CSS-first, no config file) + CSS brand variables |
| UI | HeroUI v3 (toasts), shadcn-style primitives in `src/components/ui` |
| Animation | `motion` v15, lucide-react icons |
| Auth | Better Auth (email/password + Google) with MongoDB adapter, JWT plugin |
| Data | REST calls only — all backend assumptions live in `src/lib/marketplace-api.ts` |

---

## ✨ Features & Routes

### Public
| Route | Purpose |
|---|---|
| `/` | Hero, featured listings, categories, how it works, trust highlights, about |
| `/marketplace` | Browse with URL-synced filters, sorting and pagination |
| `/listing/[id]` | Detail: gallery, seller block, views, rating, reviews, wishlist, **Buy Now → Stripe Checkout** |
| `/become-seller` | Sell-on-Bechedaw marketing + CTA |
| `/about`, `/contact`, `/faq`, `/privacy-policy`, `/terms` | Static/info pages |
| `/sign-in`, `/sign-up` | Better Auth forms; sign-up offers **Buyer / Seller** account types (admin is never registrable) |

### Dashboard (`/dashboard`, role-conditional — `user` / `seller` / `admin`)
- **Buyer**: overview, my orders, wishlist, my reviews, profile
- **Seller**: overview, my listings, add listing, orders, seller application, subscription (legacy), profile
- **Admin**: overview, listing moderation, orders, seller applications, users, payments, categories, reviews, analytics, profile

Role routing reads the Better Auth session server-side (`src/app/dashboard/layout.tsx`) and normalizes legacy role spellings (`customer→user`, `vendor →seller`) at read time — the backend enforces authorization independently.

---

## 🚀 Run Locally

### Prerequisites
- Node.js 18+ (developed on Node 24)
- **MongoDB** — Better Auth runs through `src/lib/mongodb.ts`, which reads `MONGODB_URI` + `MONGODB_DB_NAME` from `.env` (default database `Bechedaw`, the same one `bechedaw-server` uses). No hardcoded connection string; no local MongoDB needed when `.env` points at Atlas.
- `bechedaw-server` running on `http://localhost:8000` (see its README)

### 1. Install & configure

```bash
npm install
cp .env.example .env      # then fill in real values — never commit .env
```

Required in `.env`: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `baseURL`, `NEXT_PUBLIC_API_BASE_URL`, the `NEXT_PUBLIC_*` endpoint URLs (marketplace block), Stripe keys for the legacy premium flow. Google login is optional.

### 2. Start

```bash
npm run dev     # http://localhost:3000 (Turbopack)
```

### 3. Verify

```bash
npm run lint        # ESLint (does not typecheck)
npx tsc --noEmit    # typecheck
npm run build       # production build
```

There is **no test runner** — don't invent test commands.

---

## 📁 Project Structure

```text
src/
├── proxy.ts                    # Route middleware: gates /dashboard/:path* (session check)
├── app/
│   ├── layout.tsx              # Root layout: fonts, Navbar/Footer (hidden on /dashboard), toasts, chatbot
│   ├── page.tsx                # Homepage
│   ├── marketplace/            # Browse page
│   ├── listing/[id]/           # Listing detail + checkout entry
│   ├── become-seller/ about/ contact/ faq/ privacy-policy/ terms/
│   ├── (auth)/sign-in sign-up  # Better Auth forms
│   ├── dashboard/              # Role-conditional dashboards (layout reads the session)
│   └── api/auth/[...all]/      # The ONLY auth route — every Better Auth endpoint flows through it
│       └── checkout_sessions/  # Legacy premium Stripe Checkout (server-side)
├── components/
│   ├── home/ marketplace/      # Public page sections
│   ├── dashboard/              # Shell (sidebar/navbar/stat cards/tables) + buyer/seller/admin pages
│   ├── chatbot/                # Bechedaw Assistant floating widget
│   ├── auth/ shared/ ui/       # Auth forms, navbar/footer, primitives
└── lib/
    ├── marketplace-api.ts      # ★ ALL backend assumptions for the marketplace
    ├── menu-api.ts             # Legacy transport helpers (request/authedRequest/ApiError) still shared
    ├── auth.ts auth-client.ts  # Better Auth server config + browser client
    └── siteConfig.tsx          # Brand name / contact / legal date
```

---

## 🔐 Security Notes

- **Roles** are canonical `user | seller | admin`; legacy `customer`/`vendor ` values are normalized at read time (`nav-links.ts#normalizeRole`), never compared with `===`.
- **Never trust the client**: ids, roles, prices, listing status and payment state are derived server-side; the client only renders them.
- Authenticated calls attach `Authorization: Bearer <jwt>` obtained from Better Auth (`src/lib/getTokenFromClient.ts`); guests get clear 401/403 messages.
- Secrets (`BETTER_AUTH_SECRET`, Mongo URI, Stripe/Gemini keys) stay server-side. `.env*` is gitignored; `.env.example` contains placeholders only.
- Checkout redirects to Stripe-hosted pages; verification happens on the server (`/verifyOrderPayment` + signed webhook).

---

## 🤝 Paired Backend

`bechedaw-server/` (Express 5 + MongoDB native driver) — see its README for the full endpoint list, auth recipe, Stripe flows and seed instructions.

<div align="center">

Made with ❤️ for the community

</div>
