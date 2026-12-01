# SB Car Rental

Customer website and staff app for SB Car Rental. See [PLAN.md](PLAN.md) for the full plan.

| Folder | What it is | Local URL |
|---|---|---|
| `apps/web` | Customer website (English) | http://localhost:3000 |
| `apps/staff` | Staff app, installable on phones (English + Arabic) | http://localhost:3001 |
| `packages/core` | Money, Malaysia-time and status helpers shared by both apps | |
| `packages/db` | Database types and role helpers | |
| `packages/ui` | Shared UI parts (status chips, big buttons) | |
| `supabase/` | Database migrations, tests, seed data, Edge Functions | |

## First-time setup

You need **Node 22+** and **Docker** (Docker Desktop or OrbStack) for the local database.

Run these one at a time:

1. Install dependencies: `pnpm install`
2. Start local Supabase (Docker must be running). It prints the API URL and the publishable key: `pnpm db:start`
3. Create the env files, then paste the publishable key into both:
   `cp apps/web/.env.example apps/web/.env.local` and `cp apps/staff/.env.example apps/staff/.env.local`
4. Regenerate the database types, then commit the file: `pnpm db:types`
5. Run both apps: `pnpm dev`

Test accounts for local development are listed at the top of `supabase/seed.sql`.
Sign-in emails sent locally show up in Mailpit at http://127.0.0.1:54324.

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm db:test          # database tests (pgTAP), needs `pnpm db:start`
pnpm check:secrets    # no secret keys in apps/ or packages/
pnpm check:i18n       # staff app English and Arabic have the same text keys
```

## Rules for contributors

- **Business rules live in the database** (constraints, RLS, RPCs). The apps only call them.
- **Secret keys go only in Supabase Edge Function secrets**, never in `apps/` or Vercel.
- **Money is integer sen.** Display with `formatRM()` from `@sb/core`.
- **Times are stored as `timestamptz`** and shown in Malaysia time (`Asia/Kuala_Lumpur`).
- **Staff app is right-to-left in Arabic**: use logical Tailwind classes only (`ps-`/`pe-`, `ms-`/`me-`, `start`/`end`), never `pl-`/`pr-`/`left`/`right`.
- Next.js 16 renamed `middleware.ts` to **`proxy.ts`**. Read `node_modules/next/dist/docs/` before using a Next.js API you haven't used in this version.

## Hosted setup (owner does this once)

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
