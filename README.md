<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
  <img src="assets/banner-light.svg" width="100%" alt="SB Car Rental: booking website and English/Arabic staff app for a car-rental business. 209 pgTAP database tests.">
</picture>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-Next.js_16-0F766E?style=flat-square" alt="TypeScript and Next.js 16">
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL-0F766E?style=flat-square" alt="Supabase and PostgreSQL">
  <img src="https://img.shields.io/badge/client_work-public_with_permission-0F766E?style=flat-square" alt="Client work, public with permission">
  <a href="https://github.com/asad-104/sb-car-rental/actions/workflows/ci.yml"><img src="https://github.com/asad-104/sb-car-rental/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
</p>

**A paid freelance project: the customer booking website and the staff app for SB Car Rental, a car-rental business in Malaysia.** Customers search for available cars, upload their documents and book. Staff run the day from their phones: approve bookings, hand cars over, take them back, send them to service and count the cash drawer. The code is public with the client's permission.

<table>
<tr>
<td width="72%"><img src="assets/demo-web.png" width="100%" alt="Customer website home page: 'Rent a car in Malaysia. At any hour.', a date and time search form, and tomorrow's free cars with daily prices and deposits in ringgit."></td>
<td width="28%"><img src="assets/demo-staff.png" width="100%" alt="Staff app on a phone: the Cars list with plate numbers, models and green Available status chips, an Add car button and a bottom tab bar for Today, Cars, Cash and Me."></td>
</tr>
<tr>
<td align="center"><sub>Customer website</sub></td>
<td align="center"><sub>Staff app on a phone</sub></td>
</tr>
</table>

<sub>Screenshots from a local run with the repository's seed data, not the client's live data.</sub>

## Results at a glance

| What | Detail |
|---|---|
| Database tests | **209 pgTAP tests**, run in CI on every push |
| Business rules | enforced in PostgreSQL: constraints, row-level security and RPCs; the apps only call them |
| Apps | customer website (English) and an installable staff app (English and Arabic, right-to-left) |
| Status | Phase 1 (cash rentals end to end) built; notifications, reports and online payment are later phases |

## Architecture

```mermaid
flowchart LR
  C[Customer<br/>phone or browser] --> W[Customer site<br/>Next.js on Vercel]
  S[Staff on phones] --> ST[Staff app, installable<br/>Next.js on Vercel]
  W --> DB[(Supabase PostgreSQL<br/>RLS, RPCs, constraints,<br/>triggers)]
  ST --> DB
  W --> AUTH[Supabase Auth<br/>admin two-step sign-in]
  ST --> AUTH
  W --> STO[Supabase Storage<br/>car photos public,<br/>documents private]
  ST --> STO
  ST --> EF[Edge Function<br/>staff-invite]
  CRON[pg_cron<br/>no-shows, overdue cars] --> DB
```

<details>
<summary><b>How to run</b></summary>
<br>

You need **Node 22+** and **Docker** (Docker Desktop or OrbStack) for the local database.

1. Install dependencies: `pnpm install`
2. Start local Supabase (Docker must be running). It prints the API URL and the publishable key: `pnpm db:start`
3. Create the env files, then paste the publishable key into both:
   `cp apps/web/.env.example apps/web/.env.local` and `cp apps/staff/.env.example apps/staff/.env.local`
4. Regenerate the database types, then commit the file: `pnpm db:types`
5. Run both apps: `pnpm dev` (customer site on http://localhost:3000, staff app on http://localhost:3001)

Test accounts for local development are listed at the top of `supabase/seed.sql`. Sign-in emails sent locally show up in Mailpit at http://127.0.0.1:54324.

**Checks:**

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm db:test          # database tests (pgTAP), needs `pnpm db:start`
pnpm check:secrets    # no secret keys in apps/ or packages/
pnpm check:i18n       # staff app English and Arabic have the same text keys
```

</details>

<details>
<summary><b>How it is tested</b></summary>
<br>

- **Database tests (pgTAP):** 209 tests across the schema, covering roles and row-level security, the car catalogue, bookings and the booking flow, approval, handover, return, service, scheduled jobs and the cash summary.
- **CI** runs on every push: secret, i18n, design-token and database-grant checks, lint, typecheck, unit tests and a production build; then it starts a local Supabase, runs the pgTAP suite and checks that the generated database types match the committed file.

</details>

<details>
<summary><b>Rules for contributors</b></summary>
<br>

- **Business rules live in the database** (constraints, RLS, RPCs). The apps only call them.
- **Secret keys go only in Supabase Edge Function secrets**, never in `apps/` or Vercel.
- **Money is integer sen.** Display with `formatRM()` from `@sb/core`.
- **Times are stored as `timestamptz`** and shown in Malaysia time (`Asia/Kuala_Lumpur`).
- **Staff app is right-to-left in Arabic**: use logical Tailwind classes only (`ps-`/`pe-`, `ms-`/`me-`, `start`/`end`), never `pl-`/`pr-`/`left`/`right`.
- Next.js 16 renamed `middleware.ts` to **`proxy.ts`**. Read `node_modules/next/dist/docs/` before using a Next.js API you haven't used in this version.

</details>

<details>
<summary><b>Hosted setup (owner does this once)</b></summary>
<br>

1. **Supabase**: create two projects in **Southeast Asia (Singapore)**: `sb-car-rental-staging` and `sb-car-rental-prod`. Then:
   - `pnpm exec supabase link --project-ref <ref>` and `pnpm exec supabase db push`
   - Authentication → Hooks: enable **Custom Access Token** → `public.custom_access_token_hook`
   - Authentication → Sign In / Providers: Email on. Authentication → MFA: TOTP on.
   - Authentication → URL Configuration: add both app URLs to the redirect allow-list.
   - Edge Function secret: `STAFF_APP_URL`, then `pnpm exec supabase functions deploy staff-invite`
2. **Vercel**: import this repo twice, with root directories `apps/web` and `apps/staff`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` per environment (Preview → staging, Production → prod).
3. **First admin**: invite yourself from the Supabase dashboard, then run in the SQL editor:
   `update public.profiles set role = 'admin' where email = 'you@example.com';`
   Later admins and staff are invited from the staff app (`staff-invite` function).

</details>

<details>
<summary><b>Limitations</b></summary>
<br>

- **Phase 1 only.** Cash rentals work end to end. Notifications (WhatsApp, email, web push), reports and online payment are planned in [PLAN.md](PLAN.md) and not built.
- **The customer website is English only;** the staff app has English and Arabic.

</details>

<details>
<summary><b>Project structure</b></summary>
<br>

| Folder | What it is |
|---|---|
| `apps/web` | Customer website (English) |
| `apps/staff` | Staff app, installable on phones (English + Arabic) |
| `packages/core` | Money, Malaysia-time and status helpers shared by both apps |
| `packages/db` | Database types and role helpers |
| `packages/ui` | Shared UI parts (status chips, big buttons) |
| `supabase/` | Database migrations, pgTAP tests, seed data, Edge Functions |

The full build plan, data model and roadmap are in [PLAN.md](PLAN.md).

</details>

## Built with

Next.js 16, React, TypeScript, Tailwind CSS, next-intl, Supabase (PostgreSQL, Auth, Storage, Edge Functions, pg_cron), pgTAP, pnpm and Turborepo.

**AI assistance:** written with Claude Code (Anthropic) as a coding assistant. Every commit it contributed to carries a `Co-Authored-By` trailer.

## Licence

No licence is granted. This is client work, published with the client's permission; all rights reserved.
