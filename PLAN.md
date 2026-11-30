# SB Car Rental — Build Plan

## Context

A small car rental company in Malaysia needs two web apps on one backend:

- a public **customer website** where people browse, book and pay;
- a private **staff PWA** for non-technical staff to run the yard.

Bookings must show up in the staff app straight away. Everything is automated except adding cars and the physical handover and return. The project is new: there is no existing code to reuse. Your machine has only `cargomind` and `sentinelops` under `~/projects`, and neither is related.

**Status (2026-12-01):** plan approved. First answers are in (§0). No application code until the owner says go on Phase 0.

Values marked **[default]** are working assumptions until §12 is answered.

---

## 0. Decisions from the owner (2026-12-01)

These override anything later in this document that disagrees.

| # | Topic | Decision | Effect on the plan |
|---|---|---|---|
| 1 | Name | **SB Car Rental** | Branding, folder, WhatsApp sender name. |
| 2 | Age / ID | Minimum age **18**. Foreigners accepted. **Every customer must upload a passport.** | The passport is the required ID document for everyone, so DOB can't be read from a MyKad: the customer enters DOB and passport expiry, and staff check them against the passport at handover. IC is not collected. |
| 3 | Rental day / late | **24-hour blocks**, **1-hour grace**. **Late fee is set per car.** | `cars.late_fee_per_hour_sen` (required). Late fee starts 60 min after `return_at`. Default cap is one day's rate of that car (§12 Q3). |
| 4 | Security deposit | **Set per car when the car is added.** | `cars.security_deposit_sen` is required. It is a step in the Add-car wizard. There is no global default. |
| 5 | Payment gateway | **On hold** until decided with the company. | MVP is **cash at pick-up only**. Everything on Billplz/ToyyibPay, webhooks, the 30-min unpaid timeout and the optional online booking deposit moves to **Phase 4 (on hold)**. The design stays in this plan so it can be switched on later. |
| 6 | Cancellation policy | **None.** | Nothing is paid before pick-up, so customers can cancel any time before pick-up for free. Staff can cancel too. No refund rules are needed yet. |
| 7 | Flagged bookings | **Staff approve before the customer pays. Flagged bookings are never auto-cancelled.** | No approval timeout. Staff only get reminders while a booking waits. Approval → `confirmed` (pay cash at pick-up). |
| 8 | Staff devices / language | **Mostly iPhones.** Staff app in **English and Arabic**. | Staff app is bilingual with full **right-to-left (RTL)** layout for Arabic (§6.2). It is tested mainly on iPhone Safari as an installed PWA, which needs iOS 16.4+ for push. |
| 9 | Branches / hours | **One branch, open 24/7.** | No opening-hours check: customers can pick up and return at any time. `branches` stays in the schema, but the UI never shows a branch picker. Overdue and no-show jobs run around the clock, so night alerts need a recipient (§12). |
| 10 | Passport | **Passport only, for Malaysians too.** | Confirms §0 #2. The checkout says this clearly up front, so local customers without a passport know before they start. |
| 11 | Late fee cap | **No cap.** | `late_fee = hours late (after grace, rounded up) × car's hourly late fee`. The `late_fee_cap_sen` column is dropped. Admin can still waive a fee on return. |
| 12 | Licence | **No minimum years. International Driving Permit (IDP) if applicable.** | `min_licence_years` is removed. Checkout asks "Was your licence issued outside Malaysia?". If yes, the customer uploads an IDP (new `doc_kind` `idp`). If a foreign licence has no IDP, the booking is **flagged** so staff decide (some foreign licences in English are accepted without one). |
| 13 | No-show | **Auto-cancel 2 h after pick-up time.** | Confirms the `no_show_cancel` job. |
| 14 | Customer site language | **English only.** | No i18n on `apps/web` for now. |

---

## 1. Summary and assumptions

**Summary.** There is one Supabase project in the Singapore region: Postgres, Auth, Storage, Realtime, Edge Functions and pg_cron. Two Next.js apps share it:

- `apps/web` is the customer site.
- `apps/staff` is the staff PWA. Admins use the same app and see extra tabs.

All business rules live in Postgres, so they hold no matter which app, job or person triggers them. That covers availability, pricing, state transitions and the double-booking guard. The rules run as constraints, triggers and `SECURITY DEFINER` RPCs. Edge Functions do the work that needs secrets: the payment gateway, WhatsApp and email. Scheduled jobs run on pg_cron.

**Stack decisions**

| Choice | Decision | Why |
|---|---|---|
| Framework | Next.js 15 (App Router, TS) + Tailwind, for both apps | As requested. Server Components keep the customer site fast on phones. |
| Repo | **Monorepo: pnpm + Turborepo** | Both apps share DB types, pricing logic, Zod schemas and status colours. One PR can change a migration and both UIs, so types never drift. There is one developer and one backend, so two repos would only add syncing work. Vercel deploys each app as its own project from the same repo (root dirs `apps/web` and `apps/staff`). |
| Backend | Supabase Pro plan, Singapore region (`ap-southeast-1`) | Lowest latency to Malaysia. Pro is needed in production because free projects pause, and Pro adds daily backups. |
| Business logic | Postgres RPCs, with a thin client in Next.js | One source of truth that both apps and the cron jobs call. RLS cannot be bypassed from the browser. |
| Secrets | Only in Supabase Edge Function secrets | Gateway keys, Twilio and Resend keys never reach Vercel or the browser. Vercel only holds the anon key and URL. |
| Payment gateway | **On hold** (§0 #5). If one is added: **Billplz** (see table) | MVP is cash at pick-up only. |
| Languages | `next-intl`. Staff app: English + Arabic (RTL). Customer site: English | Tailwind logical classes (`ms-`/`me-`, `start`/`end`) everywhere so RTL works without separate CSS. An Arabic font (e.g. Noto Sans Arabic) is loaded only for `ar`. |
| WhatsApp | Twilio WhatsApp API, behind a `notify` interface | As requested. Meta's Cloud API is cheaper and can be swapped in later without changing callers. |
| Email | Resend | Simple API, good deliverability, React email templates. |
| Money | Integer **sen** (`bigint`) everywhere | Avoids floating-point rounding. Shown as `RM 1,234.50`. |
| Time | `timestamptz` in the DB; UI and rules use `Asia/Kuala_Lumpur` | One shared `date` helper in `packages/core`. |

**Billplz vs ToyyibPay**

| | Billplz | ToyyibPay |
|---|---|---|
| FPX fee | ~RM0.75–1.25 per transaction, depending on plan (+8% SST) | ~RM1.00 per transaction |
| Cards / e-wallets | Cards ~1.5–1.8%; e-wallets incl. DuitNow QR ~1.5% | Local cards ~1.5%, foreign cards ~2.35% |
| Callback security | **HMAC-SHA256 `X-Signature`** on callback and redirect | No reliable callback signature found. The callback must be confirmed by re-querying the bill from the server. |
| Sandbox | Yes (`billplz-sandbox.com`) | Yes (`dev.toyyibpay.com`) |
| Fees / plans | Basic is free; Standard costs a yearly fee | No setup or annual fee |
| Settlement | FPX next business day; cards T+2 | Similar |

**Recommendation: Billplz.** The fees are roughly the same at your volume. Billplz signs its callbacks, which makes the webhook path safer and simpler, and its API docs and sandbox are more mature. Both gateways still go through a `PaymentGateway` interface (`createBill`, `verifyCallback`, `getBill`), so switching later is a single adapter. I will re-check fees on the official pricing pages before you sign up: the numbers above come from third-party comparisons. Refunds are a known gap: neither gateway clearly offers a refund API for FPX, so the plan assumes admins handle refunds by hand (see §11).

**Assumptions [default] (confirm in §12)**

- One branch, open 24/7 **(confirmed)**. The schema still has a `branches` table so you can add more later.
- Customers sign in with an email magic link (no password). Phone number is required for WhatsApp.
- Guests cannot book. A light account is needed so customers can see their bookings and reuse uploaded documents.
- Rental day = 24 h blocks, rounded up, minimum 1 day **(confirmed)**. A return up to 60 min late is free (grace). After that, the car's hourly late fee applies **(confirmed)**.
- Turnaround buffer of 2 h between rentals of the same car, for cleaning.
- Flagged bookings wait for staff approval, with no time limit **(confirmed)**. Payment is cash at pick-up.
- Staff check the physical passport and licence at handover in every case. Auto-approval only checks that the uploads exist and that the data passes the rules.

---

## 2. Architecture

```mermaid
flowchart LR
  subgraph Clients
    C[Customer phone / browser]
    S[Staff PWA on phones]
  end
  subgraph Vercel
    W[apps/web<br/>Next.js customer site]
    ST[apps/staff<br/>Next.js PWA]
  end
  subgraph Supabase_SG[Supabase - Singapore]
    AUTH[Auth<br/>magic link / staff password + admin MFA]
    DB[(Postgres<br/>tables, RLS, RPCs,<br/>exclusion constraint, triggers)]
    RT[Realtime]
    STO[Storage<br/>car-photos public<br/>kyc private, inspections private]
    CRON[pg_cron + pg_net]
    subgraph EF[Edge Functions - hold all secrets]
      PC[payment-create]
      PW[payment-webhook]
      PR[payment-requery]
      ND[notify-dispatch]
    end
  end
  GW[Billplz<br/>FPX / cards / e-wallets]
  TW[Twilio WhatsApp]
  RS[Resend email]
  WP[Web Push]

  C --> W
  S --> ST
  W -->|anon/user JWT, RPCs| DB
  ST -->|staff JWT, RPCs| DB
  W & ST --> AUTH
  W & ST -->|signed upload / URLs| STO
  DB -->|postgres_changes on bookings| RT --> ST
  W -->|start payment| PC --> GW
  GW -->|redirect| W
  GW -->|callback X-Signature| PW --> DB
  CRON -->|expire, no-show, overdue, reminders| DB
  CRON -->|every minute| ND
  CRON -->|before expiring unpaid| PR --> GW
  DB -->|notifications_outbox| ND
  ND --> TW & RS & WP
```

---

## 3. Database schema

### 3.1 ERD

```mermaid
erDiagram
  profiles ||--o| customer_profiles : "has"
  profiles ||--o{ customer_documents : "uploads"
  branches ||--o{ cars : "holds"
  cars ||--o{ car_photos : "has"
  cars ||--o{ maintenance_windows : "has"
  cars ||--o{ bookings : "booked in"
  profiles ||--o{ bookings : "customer"
  bookings ||--o{ booking_events : "history"
  bookings ||--o{ payments : "paid by"
  bookings ||--o| security_deposits : "deposit"
  bookings ||--o{ inspections : "handover/return"
  bookings ||--o{ cash_movements : "cash"
  bookings ||--o{ notifications_outbox : "messages"
  payments ||--o{ webhook_events : "callbacks"

  profiles { uuid id PK "= auth.users.id" app_role role text full_name text phone text email }
  customer_profiles { uuid user_id PK id_type id_type text id_number date date_of_birth date licence_expiry date licence_issued text licence_class }
  customer_documents { uuid id PK uuid user_id FK doc_kind kind text storage_path timestamptz deleted_at }
  branches { uuid id PK text name text address jsonb opening_hours }
  cars { uuid id PK uuid branch_id FK text plate UK text make text model int year transmission transmission int seats car_status status bigint daily_rate_sen bigint deposit_sen int odometer_km bool is_active }
  car_photos { uuid id PK uuid car_id FK text path int sort }
  maintenance_windows { uuid id PK uuid car_id FK timestamptz starts_at timestamptz ends_at text reason }
  bookings { uuid id PK text ref UK uuid customer_id FK uuid car_id FK timestamptz pickup_at timestamptz return_at tstzrange block_range booking_status status payment_method payment_method payment_status payment_status bigint total_due_sen text_arr flag_reasons }
  booking_events { bigint id PK uuid booking_id FK booking_status from_status booking_status to_status uuid actor_id text note }
  payments { uuid id PK uuid booking_id FK payment_kind kind pay_method method text gateway_bill_id UK bigint amount_sen payment_row_status status }
  webhook_events { uuid id PK text gateway text event_key UK jsonb payload bool signature_valid timestamptz processed_at }
  security_deposits { uuid id PK uuid booking_id UK bigint amount_sen bigint returned_sen bigint deducted_sen timestamptz returned_at }
  inspections { uuid id PK uuid booking_id FK inspection_kind kind int odometer_km fuel_level fuel bool has_damage text_arr photo_paths }
  cash_movements { uuid id PK uuid booking_id FK cash_dir direction cash_reason reason bigint amount_sen uuid staff_id timestamptz at }
  notifications_outbox { uuid id PK uuid booking_id FK channel channel text template text dedupe_key UK timestamptz send_after outbox_status status int attempts }
```

`settings` (single row) and `audit_log` are left out of the diagram for space.

### 3.2 SQL outline (first migrations)

```sql
create extension if not exists btree_gist;

-- enums
create type app_role        as enum ('customer','staff','admin');
create type car_status      as enum ('available','on_rent','maintenance');
create type booking_status  as enum ('pending_payment','flagged','confirmed','on_rent',
                                     'overdue','returned','closed','cancelled');
create type payment_status  as enum ('unpaid','deposit_paid','paid','refund_due','refunded');
create type payment_method  as enum ('online','cash');
create type cancel_reason   as enum ('payment_timeout','no_show','customer','staff','rejected','approval_timeout');
create type payment_kind    as enum ('rental','booking_deposit','late_fee','damage');
create type fuel_level      as enum ('E','1/4','1/2','3/4','F');
create type cash_dir        as enum ('in','out');
create type cash_reason     as enum ('rental','security_deposit_taken','security_deposit_returned','late_fee','damage','float_adjust');
create type doc_kind        as enum ('ic_front','ic_back','passport','licence_front','licence_back','idp');
-- also id_type, transmission, inspection_kind, channel, outbox_status, payment_row_status

-- settings: one row, admin-editable
create table settings (
  id int primary key default 1 check (id = 1),
  force_manual_approval bool not null default false,
  min_age int not null default 18,                    -- confirmed
  payment_timeout_min int not null default 30,        -- Phase 4 (online payment, on hold)
  no_show_grace_min int not null default 120,
  turnaround_min int not null default 120,
  late_grace_min int not null default 60,             -- confirmed: 1 h grace
  -- late fee and security deposit are per car (cars table), not global
  cash_booking_deposit_sen bigint not null default 0, -- Phase 4 (on hold)
  approval_reminder_min int not null default 60,      -- remind staff; never auto-cancel
  pickup_reminder_hours int not null default 24,
  return_reminder_hours int not null default 3,
  kyc_retention_days int not null default 365,
  open_24_7 bool not null default true                -- confirmed; hours table only if this ever changes
);

create table cars (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches,
  plate text not null unique check (plate = upper(plate)),
  make text not null, model text not null,
  year int check (year between 1990 and 2100),
  transmission transmission not null, seats int not null check (seats between 2 and 15),
  fuel_type text not null default 'petrol', colour text,
  daily_rate_sen bigint not null check (daily_rate_sen > 0),
  security_deposit_sen bigint not null check (security_deposit_sen >= 0),  -- set when the car is added
  late_fee_per_hour_sen bigint not null check (late_fee_per_hour_sen >= 0), -- per car
  status car_status not null default 'available',
  odometer_km int, is_active bool not null default true,  -- soft delete
  cover_photo_path text, created_by uuid references profiles, created_at timestamptz default now(), updated_at timestamptz
);

create table bookings (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,                     -- e.g. 'KL-7F3K2' (short, readable over the phone)
  customer_id uuid not null references profiles,
  car_id uuid not null references cars,
  branch_id uuid not null references branches,
  pickup_at timestamptz not null, return_at timestamptz not null,
  block_range tstzrange not null,               -- [pickup, return + turnaround), set by trigger
  status booking_status not null,
  payment_method payment_method not null,
  payment_status payment_status not null default 'unpaid',
  -- price snapshot (never recomputed from current car rate)
  days int not null, daily_rate_sen bigint not null,
  rental_sen bigint not null, security_deposit_sen bigint not null,
  booking_deposit_sen bigint not null default 0, late_fee_sen bigint not null default 0,
  damage_fee_sen bigint not null default 0,
  amount_paid_sen bigint not null default 0,
  flag_reasons text[] not null default '{}',   -- e.g. {'underage','missing_licence','manual_mode'}
  payment_expires_at timestamptz,               -- online: created + 30 min; flagged+approved: +24 h
  approved_by uuid, approved_at timestamptz, cancel_reason cancel_reason, cancel_note text,
  handed_over_at timestamptz, handed_over_by uuid, returned_at timestamptz, returned_by uuid, closed_at timestamptz,
  created_at timestamptz default now(), updated_at timestamptz,
  check (return_at > pickup_at),
  -- THE double-booking guard: no two live bookings of one car may overlap
  constraint no_overlap exclude using gist (car_id with =, block_range with &&)
    where (status in ('pending_payment','flagged','confirmed','on_rent','overdue'))
);
create index on bookings (status, pickup_at);
create index on bookings (status, return_at);
create index on bookings (customer_id, created_at desc);
create index on bookings (payment_expires_at) where status = 'pending_payment';

create table payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings,
  kind payment_kind not null, method payment_method not null,
  gateway text, gateway_bill_id text, gateway_txn_id text,
  amount_sen bigint not null check (amount_sen > 0),
  status payment_row_status not null default 'pending',  -- pending|paid|failed|expired|refunded
  paid_at timestamptz, received_by uuid, raw jsonb, created_at timestamptz default now(),
  unique (gateway, gateway_bill_id)
);
create table webhook_events (            -- idempotency + forensic log
  id uuid primary key default gen_random_uuid(),
  gateway text not null, event_key text not null,   -- bill_id + ':' + state
  payload jsonb not null, signature_valid bool not null,
  received_at timestamptz default now(), processed_at timestamptz, error text,
  unique (gateway, event_key)
);
create table cash_movements (...);   -- every cash in/out, written ONLY by RPCs
create table security_deposits (...);-- taken_at/by, returned_at/by, returned_sen, deducted_sen, reason
create table inspections (...);      -- kind handover|return, odometer, fuel, has_damage, notes, photo_paths
create table maintenance_windows (...);  -- car_id, starts_at, ends_at (null = open-ended), reason
create table notifications_outbox (...); -- unique dedupe_key, e.g. 'pickup_reminder:<booking_id>'
create table booking_events (...);   -- appended by trigger on every status change
create table audit_log (...);        -- actor, action, entity, before/after jsonb
```

**Why maintenance is not part of the exclusion constraint.** When a car comes back damaged, it may already have future bookings. If maintenance were in the constraint, the system would refuse to record the repair. Instead:

- Customer search hides a car that has `status = 'maintenance'` or a maintenance window overlapping the requested dates.
- A trigger on `maintenance_windows` sets any overlapping live bookings to `flagged` with reason `car_unavailable`, so staff swap the car (see `reassign_car` RPC).

**Key triggers and RPCs (all `SECURITY DEFINER`, all check `auth_role()` and the current state)**

| RPC | Who | What it does |
|---|---|---|
| `search_available_cars(pickup, return)` | anon | Checks minimum duration (open 24/7). Returns active cars with no overlapping live booking (incl. turnaround), no maintenance overlap and not in maintenance. Returns the computed price. |
| `quote(car_id, pickup, return, method)` | anon | Price breakdown via `price_booking()`. |
| `create_booking(car_id, pickup, return, method)` | customer | Recomputes the price on the server and runs `evaluate_auto_approval()`. Inserts the booking as `pending_payment` (online), `confirmed` (cash, no deposit), `pending_payment` (cash + booking deposit) or `flagged`. Turns an exclusion violation (`23P01`) into a friendly "just booked by someone else". Queues the confirmation message. |
| `approve_booking(id)` / `reject_booking(id, reason)` | staff | flagged → confirmed or pending_payment (with link), or flagged → cancelled(rejected). |
| `hand_over(id, inspection, deposit, cash)` | staff | One transaction. Writes the handover inspection, the security deposit and the cash movement (if paid now). Booking → `on_rent`, car → `on_rent`. Refuses if a cash booking is unpaid and no cash was recorded. |
| `record_cash(id, amount, reason)` | staff | Cash in. Updates `amount_paid_sen` and `payment_status`. |
| `mark_returned(id, inspection, deposit_return)` | staff | Return inspection. Computes the late fee. Booking → `returned` (or straight to `closed` when nothing is owed). Car → `maintenance` if damaged, else `available`. Records the deposit return or deduction as a cash out. |
| `close_booking(id)` | staff | returned → closed once the balance is 0 and the deposit is settled. |
| `send_to_service(car_id, until)` / `back_in_service(car_id)` | staff | Opens or closes a maintenance window and sets car status. |
| `reassign_car(booking_id, new_car_id)` | staff | Moves a booking to another free car. The exclusion constraint still guards it. |
| `cancel_booking(id, reason)` | customer (own, before pickup) / staff | → cancelled. Sets `refund_due` if anything was paid. |
| `update_settings`, `set_car_rate` | admin | |
| `report_daily_cash(date)`, `report_earnings(from,to,grain)`, `report_utilisation(from,to)` | staff (cash) / admin (all) | |

Shared pure SQL functions: `price_booking()`, `rental_days()`, `late_fee()`, `evaluate_auto_approval()`, `age_on(dob, date)`. Every customer gives a passport (§0 #2). The customer types their DOB and passport number and expiry, and staff compare them with the physical passport at handover.

**Auto-approval rules (`evaluate_auto_approval`).** Every failing rule adds a reason to `flag_reasons`. If there are any reasons, or `force_manual_approval` is on, the status is `flagged`.

1. The dates are free. This is guaranteed by the constraint at insert time.
2. A passport (photo page) upload exists, and a licence (front) upload exists.
3. Age on the pickup date is at least `min_age` (18).
4. The passport and licence are valid through `return_at`. There is no minimum number of years holding a licence.
5. If the licence was issued outside Malaysia, an IDP upload exists. If not, the reason is `foreign_licence_no_idp` and staff decide.
6. The customer is not on a blocklist (`customer_profiles.blocked`).

`doc_kind` keeps `ic_front`/`ic_back` unused for now, in case IC is accepted later.

### 3.3 Row Level Security

Role comes from a **Custom Access Token Auth Hook** that copies `profiles.role` into the JWT. RLS reads it via `auth_role()`, with no table lookup per row. RLS is enabled on every table. Status changes happen **only through RPCs**: neither customers nor staff get direct `UPDATE` on `bookings` or `payments`.

| Table | anon | customer | staff | admin |
|---|---|---|---|---|
| cars | via `public_cars` view (active; no internal cols) | same | select all, insert, update (not rate) | all + rate + soft-delete |
| car_photos / storage `car-photos` | read (public bucket) | read | insert/delete | all |
| bookings | – | select own | select all | select all |
| customer_profiles | – | select/insert/update own (not `blocked`, `verified_*`) | select all, update `verified_*` | all |
| customer_documents / storage `kyc` | – | insert + select own (`kyc/{uid}/…`), no delete after booking | select via 5-min signed URLs | same |
| payments | – | select own booking's | select all | select all |
| cash_movements, security_deposits, inspections | – | select own inspections only | select all | select all |
| settings | read public subset via `public_settings` view | same | read | update |
| webhook_events, notifications_outbox | – | – | – | select |
| audit_log, booking_events | – | own booking's events | select | select |

Writes from Edge Functions use the service-role key, which exists only in Edge Function secrets.

**Tests.** Every RLS row above becomes a pgTAP test (§10).

---

## 4. State machines

### 4.1 Booking

`status` (where the rental is) is kept separate from `payment_status` (money), because a cash booking can be `confirmed` but `unpaid`.

```mermaid
stateDiagram-v2
  [*] --> pending_payment: create (online, rules pass)\nor cash + online booking deposit
  [*] --> confirmed: create (cash, rules pass, no deposit)
  [*] --> flagged: create (any rule fails / manual mode)

  flagged --> pending_payment: staff Approve (online, Phase 4) → pay link
  flagged --> confirmed: staff Approve (cash)
  flagged --> cancelled: staff Reject only (never auto-cancelled)

  pending_payment --> confirmed: webhook paid (signature ok)
  pending_payment --> cancelled: cron: payment_expires_at passed\n(after requery confirms unpaid)

  confirmed --> on_rent: staff "Car handed over"
  confirmed --> cancelled: cron: no-show (pickup + 2h, cash)\nor customer/staff cancel
  confirmed --> flagged: car sent to service (needs swap)

  on_rent --> overdue: cron: now > return_at + grace
  on_rent --> returned: staff "Car returned"
  overdue --> returned: staff "Car returned" (late fee auto)

  returned --> closed: balance 0 & deposit settled (auto on return when nothing owed)
  cancelled --> [*]
  closed --> [*]
```

Car status follows bookings:

- `on_rent` at handover.
- At return: `maintenance` if damaged, else `available`.
- `maintenance` ↔ `available` by "Send to service" and "Back in service".

**MVP (cash only):** the `pending_payment` state and the online paths are not used until Phase 4. A new booking is `confirmed` if the rules pass, else `flagged`.

### 4.2 Online payment (including timeouts and webhooks) — Phase 4, on hold

```mermaid
stateDiagram-v2
  [*] --> bill_created: payment-create EF\n(server price, Billplz bill, payments row 'pending')
  bill_created --> paid: callback X-Signature valid & state=paid\n→ webhook_events insert (unique key)\n→ payments.paid, booking confirmed
  bill_created --> paid: redirect/requery shows paid\n(callback lost)
  bill_created --> expired: cron at T+30min: requery says unpaid\n→ booking cancelled(payment_timeout)
  expired --> late_paid: callback paid AFTER cancel
  late_paid --> paid: car still free → re-confirm booking
  late_paid --> refund_due: car taken → booking refund_due + alert admin
  paid --> [*]
```

**Webhook handling (`payment-webhook`)**

1. Verify `X-Signature` (HMAC-SHA256 with the X-Signature key, compared in constant time). If it fails, log with `signature_valid=false` and return 400.
2. Insert into `webhook_events` keyed by `bill_id:state`. On a unique conflict, return 200 straight away (the event was already handled).
3. Call `apply_gateway_payment(bill_id, paid, amount, txn_id)` in one transaction:
   - lock the payment row (`for update`);
   - check that the amount equals the expected amount;
   - mark it paid;
   - update the booking;
   - queue the receipt.

   Running it twice changes nothing.
4. Always return 200 to the gateway after storing the event, so it doesn't retry forever. Failures go into `webhook_events.error` and an admin alert.

The **redirect** page never trusts its query string. It calls `payment-requery` and shows the real status.

---

## 5. Automated jobs, triggers and Edge Functions

| Name | Kind | Fired by | Does |
|---|---|---|---|
| `bookings_set_block_range` | trigger (before ins/upd) | booking write | Sets `block_range = [pickup, return + turnaround)`. A trigger is used because `timestamptz + interval` is not immutable, so it can't be a generated column. |
| `bookings_status_log` | trigger (after upd) | status change | Appends to `booking_events` and `audit_log`. Queues notifications for the new status. |
| `bookings_sync_car_status` | trigger | on_rent / returned | Keeps `cars.status` in step. |
| `maintenance_flag_conflicts` | trigger | maintenance window insert | Flags overlapping live bookings with `car_unavailable`. |
| Realtime | publication | bookings, cars, cash_movements | The staff app subscribes to `postgres_changes`, filtered by RLS. New booking → card appears, plus sound and vibration. |
| `expire_unpaid` *(Phase 4)* | pg_cron, every 1 min | `pending_payment` with `payment_expires_at < now()` | Calls `payment-requery` first (via pg_net). If still unpaid: cancel with `payment_timeout`, which frees the car, and notify the customer. |
| `no_show_cancel` | pg_cron, every 5 min | `confirmed` and `pickup_at + 2h < now()` and not handed over | Cancel with `no_show`. The booking deposit is kept or refunded per a §12 answer. Notify customer and staff. |
| `mark_overdue` | pg_cron, every 5 min | `on_rent` and `return_at + grace < now()` | → `overdue`. Alerts customer and staff (WhatsApp + push). Re-alerts staff every 2 h. |
| `queue_reminders` | pg_cron, every 15 min | booking times | Queues the pickup reminder (24 h before; skipped if the booking was made less than 24 h ahead) and the return reminder (3 h before). `dedupe_key` stops duplicates. |
| `approval_reminder` | pg_cron, every 15 min | `flagged` waiting longer than `approval_reminder_min` | Reminds staff again (push, plus WhatsApp to the owner). **Never cancels** (§0 #7). |
| `dispatch_outbox` | pg_cron, every 1 min | pg_net → `notify-dispatch` EF | Sends due outbox rows. Retries with backoff, up to 5 attempts, then marks failed and shows it on the admin dashboard. |
| `kyc_purge` | pg_cron, daily 03:00 MYT | `kyc_retention_days` after the customer's last closed booking | Deletes passport, licence and IDP files from storage and sets `deleted_at` (PDPA). |
| `daily_owner_summary` | pg_cron, daily 21:00 MYT | – | WhatsApp or email to the owner: cash total, bookings, overdue (Phase 3). |
| `payment-create` *(Phase 4)* | Edge Function | customer taps Pay | Re-reads the booking and price from the DB (never the client), creates the Billplz bill (callback + redirect URLs, 30-min expiry), inserts a `payments` row and returns the bill URL. |
| `payment-webhook` *(Phase 4)* | Edge Function (public, `verify_jwt=false`) | Billplz callback | §4.2 |
| `payment-requery` *(Phase 4)* | Edge Function | redirect page, `expire_unpaid` | `GET bill`. Applies the same `apply_gateway_payment`. |
| `notify-dispatch` | Edge Function | cron | Renders templates. Sends WhatsApp (Twilio, pre-approved templates), email (Resend) and web push. |
| `receipt` | route in `apps/web` | link in the email | Printable receipt page for an authorised customer. PDF later if needed. |

**Notification templates (WhatsApp + email):**

- booking received (flagged)
- booking confirmed + receipt
- payment link (after approval)
- payment expired / booking cancelled
- pickup reminder
- return reminder
- overdue (customer)
- overdue (staff)
- return receipt (late fee, deposit returned)

Staff also get web push for new bookings, flagged bookings and overdue cars.

---

## 6. Screens

### 6.1 Customer website (`apps/web`, mobile-first, English)

In the MVP, checkout has no online payment: step 3 just shows "Pay cash at pick-up" with the total and the car's security deposit. ID is **passport for everyone** (§0 #2): step 1 asks for passport number, expiry, nationality, DOB, licence expiry and "Licence issued outside Malaysia? Yes/No". Step 2 uploads the passport photo page, the licence and, if the licence is foreign, the IDP. Pick-up and return can be any time of day (24/7), and there is no branch picker.

| Screen | Main parts | Actions |
|---|---|---|
| Home `/` | Hero, date/time pickers (MYT; any time, 24/7), "Find cars" | Search |
| Results `/cars?from&to` | Car cards: photo, name, seats, transmission, **total price for the dates**, deposit | Filter (transmission, seats), sort by price, open car |
| Car detail `/cars/[id]` | Photo carousel, specs, price breakdown, rules (age, deposit, late fees) | "Book this car" |
| Sign in `/login` | Email → magic link; phone number required | |
| Checkout step 1: Your details | Name, phone, IC / passport number (DOB auto from MyKad), licence expiry and issue date | Next |
| Checkout step 2: Documents | Camera/file upload for IC (or passport) and licence; preview; reused on later bookings | Next |
| Checkout step 3: Payment | Choose **Pay online now** or **Pay cash at pick-up** (+ optional small online deposit); full price breakdown | Confirm |
| Checkout step 4: Review | Summary + T&C and privacy notice tickboxes | "Confirm booking" → Billplz, or done |
| Payment return `/pay/return` | Real status from requery: paid / pending / failed; retry button until expiry | |
| Booking `/bookings/[ref]` | Status timeline, pickup info and map, amount paid or due, receipt | Cancel (before pickup), WhatsApp us |
| My bookings `/bookings` | Upcoming / past | |
| Account `/account` | Profile, documents (replace), delete-my-data request | |
| Static | T&C, privacy notice (PDPA, EN/BM), FAQ, contact | |

### 6.2 Staff app (`apps/staff`, installable PWA)

**Simplicity rules (enforced in the shared `packages/ui` staff kit)**

- One primary button per screen. It fills the width, is at least 64 px tall, uses an 18 px+ label and an icon, and always names the action ("Car handed over").
- Colour = status, used the same way everywhere:
  - Green: Available
  - Blue: On rent
  - Orange: Service
  - Red: Overdue
  - Amber: Needs approval
  - Grey: Cancelled or closed

  The text label is always shown too, never colour alone.
- Taps over typing:
  - Dropdowns and big chips for choices.
  - The number pad only for amounts, and amounts are **prefilled**.
  - The phone camera for photos.
  - The only free text is optional notes.
- One question per screen in multi-step flows, with a progress dots bar, a big **Next** button and a **Back** button.
- A confirm sheet for anything involving money or that can't be undone, showing a plain summary ("Received **RM 450** cash from Ali for **KL-7F3K2**?").
- Language: **English and Arabic** (§0 #8). The choice is made on first launch and can be changed in Me; it is saved per staff profile.
  - Arabic switches the whole app to right-to-left: tab order, wizard Back/Next, arrows and progress dots mirror.
  - Numbers, plates and amounts stay in Western digits (`RM 450`, `WXY 1234`) in both languages, so they match receipts and number plates.
  - Every string lives in `messages/en.json` and `messages/ar.json`. CI fails if a key is missing in either.
  - No jargon: "Booking", not "reservation entity". Arabic copy is reviewed by a native speaker on staff before launch.
- iPhone first: tested on iPhone Safari as an installed PWA (Add to Home Screen). Buttons sit above the home-indicator area (safe-area insets), and the camera uses `<input capture>`, which works on iOS.
- Works on a cheap Android phone in sunlight: high contrast, large text and offline-tolerant reads.
- Bottom tab bar with 4 tabs; admins see 5.

| Screen | Parts | Actions (big buttons) |
|---|---|---|
| Login | Email + password once, stays signed in 30 days; admin adds TOTP | Sign in |
| **Today** (home) | Stacked sections with counts: **Needs approval**, **Pick-ups today**, **Returns today**, **Overdue**, **On rent now**. Each item is a card: car photo, plate, customer name, time, coloured status chip. New bookings slide in live and play a sound. | Tap card |
| Booking card detail | Car, customer, times, money box (Total / Paid / **To collect**), documents (tap to view) | One button per state: **Approve booking** / **Reject** (flagged) · **Start handover** (confirmed) · **Start return** (on_rent/overdue) · **Close booking** (returned, if owed) · secondary: Call / WhatsApp customer |
| Handover wizard | 1 Check passport and licence match the person and the typed details (✓ chip) → 2 Photos: front, back, left, right, dashboard → 3 Odometer (number pad) → 4 Fuel (5 big chips E…F) → 5 Security deposit (prefilled amount, cash/transfer chip) → 6 **Cash received** (prefilled balance; skipped if paid online) → confirm | **Car handed over** |
| Return wizard | 1 Photos → 2 Odometer → 3 Fuel → 4 Any damage? **Yes / No** (Yes → photos + short note) → 5 Late fee (auto-calculated, shown; admin can waive) → 6 Deposit: **Return full** / **Keep part** (amount + reason dropdown) → confirm | **Car returned** (damage → car goes to Service automatically) |
| Cars | Grid of car cards with photo, plate and status colour; filter chips by status | Tap → car detail |
| Car detail | Photos, upcoming bookings, history | **Send to service** (pick: 1 day / 3 days / 1 week / Not sure) · **Back in service** · Edit (admin) |
| **Add car** wizard | One question per screen: 1 Photos (camera, cover first) → 2 Make (dropdown of common makes: Perodua, Proton, Honda, Toyota…) → 3 Model (dropdown filtered by make + "Other") → 4 Year (wheel) → 5 Plate (big text field, auto-uppercase) → 6 Auto/Manual → 7 Seats (chips 4/5/7/8) → 8 Daily rate (prefilled from a similar car) → 9 **Security deposit** (RM, number pad) → 10 **Late fee per hour** (RM, number pad) → 11 Review | **Add car** |
| Cash | Today's drawer: cash in, cash out (deposits returned), **expected in drawer**, list of movements | Admin: **Close day** (enter counted amount → variance saved) |
| Me | Name, language, notifications on/off, sign out | |
| *Admin* → Settings | Manual approval switch (big toggle), min age, timeouts, turnaround (deposit and late fee are per car, under Pricing) | Save |
| *Admin* → Pricing | Per-car daily rate, deposit override | |
| *Admin* → Reports | Daily cash, earnings by day/month (chart + table), utilisation per car, CSV export | |
| *Admin* → Staff | Invite staff (email), role, deactivate | |
| *Admin* → Customers | Search, view documents, block/unblock, handle data deletion requests | |
| *Admin* → System | Failed notifications, payment issues (refund_due, late paid), webhook log | Mark refunded |

---

## 7. Security

- **Auth**
  - Customers: magic link, using the email OTP code for in-app browsers that block links.
  - Staff: invite-only. Sign-ups are disabled in the staff app, and middleware rejects any session whose role is not `staff` or `admin`.
  - Admin: TOTP MFA required (Supabase MFA, checked by `aal2` in RLS for admin-only writes).
- **Roles** live in `profiles.role` and reach the JWT through the Auth Hook. Only an admin RPC can change a role, and the change is audited.
- **All business transitions are in RPCs** that re-check role and state. The browser can never set price, status or `amount_paid`.
- **Secrets** stay only in Supabase Edge Function secrets (Billplz API + X-Signature keys, Twilio, Resend, VAPID private key, service role). Vercel gets only `NEXT_PUBLIC_SUPABASE_URL` and the anon key. CI checks that no `SERVICE_ROLE` string appears in `apps/`.
- **Uploads**
  - The `kyc` and `inspections` buckets are **private**.
  - Path is `kyc/{user_id}/{uuid}.jpg`, with storage RLS: owner insert and read; staff read.
  - Staff see files only through 5-minute signed URLs.
  - EXIF is stripped and images are resized on the client.
  - Allowed: `image/jpeg`, `image/png`, `image/webp`, `application/pdf` only, max 8 MB.
  - `car-photos` is public: these are marketing photos.
- **Web hardening**
  - CSP and security headers.
  - Rate limits on `create_booking`, magic-link requests and the webhook (Supabase auth rate limits + a per-user limit table in the RPC).
  - Turnstile on the login form if abuse appears.
- **Audit:** every status change, cash movement, setting change and role change goes to `audit_log` with the actor.
- **PDPA 2010 (incl. 2024 amendments)**
  - Privacy notice in English and BM at collection, stating purpose (identity, age and licence check for rental; legal and insurance), retention, and who it is disclosed to (insurer, police on request).
  - Consent tickbox recorded with version and timestamp.
  - Data minimisation: only the needed fields are stored. The IC number is shown masked (`******-**-1234`) except to admins.
  - Retention: KYC images are deleted after `kyc_retention_days` (default 12 months after the last closed booking). Booking and financial records are kept 7 years for tax.
  - Access, correction and deletion requests are handled through Account → admin queue.
  - **Data breach notification**: the amendments require notifying the Commissioner (and affected people when there is significant harm). Document a short breach runbook and name a **Data Protection Officer** if the thresholds apply.
  - **Cross-border transfer**: Supabase is in Singapore, and the amended Act allows transfers where the destination has substantially similar protection or safeguards are in place. State this in the privacy notice.
  - Backups are encrypted (Supabase). Access to the production dashboard is limited to the owner and the developer, with 2FA.

---

## 8. Folder structure

```
car-rental/
├─ PLAN.md
├─ apps/
│  ├─ web/                     # customer site (Vercel project 1, example.my)
│  │  ├─ app/(public)/…        # home, cars, car/[id], legal
│  │  ├─ app/(account)/…       # checkout, bookings, account
│  │  ├─ app/pay/return/
│  │  └─ lib/supabase/         # server/client helpers
│  └─ staff/                   # staff PWA (Vercel project 2, staff.example.my)
│     ├─ app/(auth)/login/
│     ├─ app/(app)/today/  bookings/[id]/{handover,return}/  cars/  cars/new/
│     ├─ app/(app)/cash/  me/  admin/{settings,pricing,reports,staff,customers,system}/
│     ├─ public/manifest.webmanifest, icons/
│     └─ app/sw.ts             # service worker (Serwist): offline shell + web push
├─ packages/
│  ├─ db/                      # generated Supabase types, typed RPC wrappers
│  ├─ core/                    # pricing (mirrors SQL, for display), dates (MYT), status maps, zod schemas, money fmt, MyKad parser
│  ├─ ui/                      # shared Tailwind preset, StatusChip, CarCard, BigButton, Wizard, MoneyInput
│  └─ config/                  # eslint, tsconfig, tailwind preset
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/              # 0001_extensions … 00xx_reports.sql
│  ├─ functions/
│  │  ├─ _shared/              # gateway adapter (billplz.ts, toyyibpay.ts), notify adapters, cors
│  │  ├─ payment-create/  payment-webhook/  payment-requery/  notify-dispatch/
│  ├─ tests/                   # pgTAP: constraints, RLS, RPCs, cron functions
│  └─ seed.sql                 # demo branch, cars, staff, customers
├─ e2e/                        # Playwright: customer + staff flows
├─ turbo.json  pnpm-workspace.yaml  package.json
└─ .github/workflows/ci.yml    # lint, typecheck, unit, supabase db test, e2e on preview
```

---

## 9. Phased roadmap

Each task is small enough to build, test and demo by itself. ✅ = its acceptance criteria.

### Phase 0 — Foundations (≈ 2–3 days)
1. Monorepo scaffold: pnpm, Turborepo, both Next.js apps, `packages/*`, CI. ✅ `pnpm build`, `lint` and `typecheck` are green in CI.
2. Local Supabase + Singapore project (staging + prod). Migration pipeline; `supabase gen types` into `packages/db`. ✅ A migration applies locally and to staging, and types regenerate.
3. Auth + roles: `profiles`, Auth Hook, `auth_role()`, staff invite, middleware guards. ✅ A customer can't open the staff app, and pgTAP checks the JWT claim.
4. Vercel projects + domains + env separation. ✅ Preview deploys per PR for both apps.

### Phase 1 — MVP: cars, booking, staff dashboard, cash (≈ 3–4 weeks)
1. `settings`, `branches`, `cars`, `car_photos` + RLS + storage buckets. ✅ pgTAP: anon sees active cars only, staff can insert, customers can't.
2. Staff **Add car** wizard + Cars grid + car detail. ✅ A staff member adds a car using only phone taps and camera, in under 2 minutes.
3. `bookings` + exclusion constraint + `block_range` trigger + `price_booking()` / `rental_days()`. ✅ The concurrency test passes: 50 parallel inserts for the same car and dates → exactly 1 succeeds. Pricing unit tests pass (edge: 24 h + 59 min = 1 day; 25 h = 2 days).
4. `search_available_cars` + customer Home / Results / Car detail. ✅ A booked car disappears from overlapping searches, including the turnaround buffer.
5. Customer auth + profile + document upload (private `kyc` bucket). ✅ Customer A cannot read customer B's files (pgTAP + manual check with signed URLs).
6. `evaluate_auto_approval` + `create_booking` (cash path) + checkout UI. ✅ Underage, missing licence and manual-mode cases each land in `flagged` with the right reason. A clean case lands in `confirmed`.
7. Staff **Today** screen with Realtime. ✅ A booking made on phone A appears on phone B within 2 seconds, with a sound.
8. Approve / Reject. ✅ The state changes and the audit row records who did it.
9. Handover wizard + `hand_over` RPC + `cash_movements` + `security_deposits` + `inspections`. ✅ After handover the car shows blue "On rent", and the drawer shows cash in.
10. Return wizard + `mark_returned` + late fee + damage → maintenance. ✅ A damaged return sends the car to Service and flags its next booking for a swap.
11. Send to service / Back in service / reassign car. ✅ Search hides cars in service.
12. Cron: `no_show_cancel`, `mark_overdue` (in-app alert only for now). ✅ With a fake clock (`now()` override in tests), the jobs move the right bookings.
13. Basic Cash tab (today's drawer). ✅ The total matches the sum of the day's movements.
14. Admin settings (incl. **force manual approval** switch). ✅ When the switch is on, every new booking is flagged.
15. PWA install (manifest, icons, offline shell). ✅ Installs on Android Chrome and iOS Safari.

**MVP exit criteria:** a real staff member can run a full cash rental from booking to closed on their own phone with no help, and no double booking is possible.

### Phase 2 — Notifications (≈ 1–2 weeks)
1. `notifications_outbox` + `notify-dispatch` + email (Resend) templates. ✅ The confirmation email arrives with booking details (amount to pay in cash, deposit).
2. WhatsApp via Twilio: templates submitted and approved, sender "SB Car Rental" registered. ✅ Confirmation and reminders arrive on WhatsApp. If WhatsApp fails, email is used.
3. `queue_reminders`, overdue alerts to customer and staff, `approval_reminder`. ✅ No duplicates (dedupe key) across cron reruns.
4. Staff web push (new booking, flagged, overdue). ✅ Push arrives on an installed iPhone PWA (iOS 16.4+) with the app closed.
5. Customer notified when a flagged booking is approved or rejected. ✅ The message arrives in under a minute.

### Phase 3 — Reports + polish (≈ 2 weeks)
1. Report RPCs + admin Reports screens: daily cash, earnings by day/month, utilisation per car, CSV export. ✅ Numbers match hand-calculated fixtures.
2. Close-day drawer reconciliation (counted vs expected). ✅ The variance is stored and shown.
3. Admin System screen (failed notifications, `refund_due`, webhook log). ✅ Every failure is visible and can be acted on.
4. PDPA: `kyc_purge`, data-deletion request flow, privacy notice versions. ✅ A purge test deletes files older than the retention period and keeps recent ones.
5. Daily owner summary. BM translation. Accessibility pass (WCAG AA contrast, tap targets). SEO for the customer site.
6. Load / perf: search under 300 ms at p95 with 200 cars × 2 years of bookings.
7. Second usability round with staff, in both English and Arabic. Fix the top issues.

### Phase 4 — Online payment (ON HOLD until the company decides, §0 #5)
1. `payments` / `webhook_events` tables + gateway adapter (Billplz) in `_shared`. ✅ Unit tests for signature verification using Billplz's documented test vectors.
2. `payment-create` + checkout "Pay online" + `/pay/return` with requery. ✅ A sandbox FPX payment confirms the booking.
3. `payment-webhook` (signature, idempotency, amount check). ✅ A replayed callback is a no-op, a bad signature gives 400 and is logged, and a wrong amount fails and raises an alert.
4. `expire_unpaid` with requery-before-cancel, plus the late-paid path. ✅ All the payment scenarios in §10 pass.
5. Optional online booking deposit for cash bookings. ✅ The deposit shows as paid, and the balance is prefilled at handover.
6. Approve-then-pay for flagged online bookings. ✅ The payment link is sent on approval. The booking is never auto-cancelled while it waits for approval.

The schema in Phase 1 already has `payment_method`, `payment_status` and `amount_paid_sen`, so Phase 4 adds tables and functions without changing existing ones.

---

## 10. Testing plan

- **Unit (Vitest):** `packages/core` money formatting, MYT date maths (DST-free, but test month and year edges), the MyKad DOB parser (including the 1900s/2000s century rule), the price display mirror, and status → colour maps.
- **Database (pgTAP, `supabase test db`):**
  - Every RLS cell in §3.3: allowed and denied, for each role.
  - Every RPC's happy path and its rejected transitions (e.g. `hand_over` on a `flagged` booking fails).
  - Auto-approval rule matrix.
  - Late fee and day rounding.
  - Cron functions, called directly with a mocked `now()` (all time-based functions take `p_now default now()`).
- **Double-booking (integration):**
  - A script fires 50 concurrent `create_booking` calls through PostgREST for overlapping ranges → exactly 1 succeeds and 49 get the friendly conflict error.
  - Edge cases: back-to-back bookings with turnaround (allowed when the gap ≥ buffer), a cancelled booking frees its range, `reassign_car` into a conflict fails.
- **Webhooks (integration against the local Edge Runtime):**
  1. valid signature → paid once;
  2. same callback 5× in parallel → one payment and one notification;
  3. tampered signature or amount → rejected and logged;
  4. callback lost → redirect requery confirms;
  5. pay after 30-min cancel with the car still free → re-confirmed;
  6. pay after cancel with the car taken → `refund_due` + admin alert.

  Then a final pass against the real Billplz sandbox.
- **E2E (Playwright):** the customer books (mobile viewport) and the staff page sees it live. Full cash lifecycle. Online sandbox lifecycle on staging.
- **Usability test with real staff (end of Phase 1 and Phase 3):**
  - Who: 3–5 staff, on their own phones, in the yard.
  - Script:
    1. add a car;
    2. approve a flagged booking;
    3. hand over a car and take cash;
    4. take back a damaged car;
    5. find today's cash total.
  - Measure success without help, time per task and errors. Watch where they hesitate (think-aloud).
  - Target: every task done unaided; handover under 3 minutes.
  - Fix, then retest.

---

## 11. Risks and open issues

| Risk | Mitigation |
|---|---|
| Gateway merchant approval needs SSM documents and a bank account, and takes days to weeks | Apply at the start of Phase 1. Build against the sandbox meanwhile. |
| WhatsApp sender and template approval (Meta) can take 1–2+ weeks | Submit templates early in Phase 2. Email is the fallback. |
| FPX refunds may need manual bank transfer (no clear refund API) | `refund_due` queue + "Mark refunded" admin action. Approval-before-payment on flagged bookings keeps refunds rare. |
| Callback lost or late | Requery before expiring. Late-paid path. Redirect page requery. |
| Damaged car with future bookings | Auto-flag + `reassign_car`. Admin sees the "needs swap" list. |
| Fake or poor-quality IC or licence photos | Auto-approval checks rules only. Staff check the physical documents at handover (wizard step 1). |
| iOS PWA limits (push only when installed, iOS 16.4+; storage can be evicted) | Install guide for staff. Android phones recommended for staff. |
| Staff phone lost or stolen | Admin can deactivate a user (revokes sessions). Short-lived signed URLs. No KYC is cached offline. |
| Timezone or rounding bugs in money and time | Everything is in integer sen; all rules are in SQL; MYT edge tests. |
| Supabase free-tier pause and backups | Pro plan in production (~USD 25/month); PITR optional. |
| Late return with no answer from the customer | Overdue escalation to staff every 2 h. Owner decides the policy (§12). |

---

## 12. Questions for you (blocking business rules)

**Answered 2026-12-01 (see §0 #1–#14):** name, minimum age, passport only for everyone, 24 h day + 1 h grace, per-car late fee (no cap) and deposit, gateway on hold, no cancellation fee, approve-before-pay with no auto-cancel, iPhones, English + Arabic staff app, one branch open 24/7, no minimum licence years, IDP for foreign licences, 2 h no-show auto-cancel, English-only customer site.

**Still open:**
- **Q-A.** Is the security deposit paid in cash only, or also by bank transfer / DuitNow? *(Owner is checking with the company. The plan keeps a method dropdown — cash / transfer — so either answer fits without schema changes.)*
- **Q-B.** Who gets overdue, no-show and new-booking alerts at night, since the business runs 24/7: all staff, the person on duty, or the owner?
- **Q-C.** Should a customer be able to cancel online right up to the pick-up time? *(Default: yes.)*
- The remaining items in the original list below (fleet size, SST, extras, IC visibility, alert recipients, rental agreement e-signature, accounts) are still open but don't block Phase 0–1.

**Original list:**

**Company and setup**
1. Company name and domain (for the folder, branding, and the WhatsApp sender)? How many **branches** now, and are more planned within a year?
2. **Opening hours** for pick-up and return, by day? Any public-holiday closures? Can customers pick up or return outside hours (key box or delivery)?
3. Roughly how many **cars**, and how many bookings a month (affects gateway plan and WhatsApp cost)?
4. Do you have an **SSM registration** and business bank account for the gateway? Are you **SST-registered** (do prices include service tax)?

**Customers and approval**

5. **Minimum age** (and maximum, if any)? Minimum **years holding a licence**? Do you accept foreigners (passport + international driving permit)?
6. Guest checkout, or must customers create an account (magic link)? Email or **phone/WhatsApp OTP** sign-in (SMS OTP costs money per message)?
7. For **flagged** bookings: is approve-first-then-pay fine? How fast should staff respond, and should a booking auto-reject if nobody acts (after how long)?

**Pricing and money**

8. Daily rate per car, or per category? Any weekend, holiday or long-rental (weekly or monthly) discounts? Minimum rental length?
9. How do you count a **day** (24 h blocks)? Is there a grace period before an extra day or late fee is charged?
10. **Late fee** rule: per hour (how much?), capped at one day's rate? When does a late rental become "overdue" for alerts?
11. **Security deposit**: one amount for all cars or per car? Cash only, or also online or bank transfer? How soon is it returned after inspection?
12. **Cash bookings**: do you want the small online booking deposit (how much)? On a **no-show**, is it kept or refunded?
13. **Cancellation policy** for customers: free until when? Refund rules for online payments?
14. Extras to sell: child seat, extra driver, delivery, insurance or CDW, fuel policy (full-to-full)? Charges for fuel shortfall or cleaning?
15. **Turnaround buffer** between rentals (my default is 2 h)?

**Staff and operations**

16. How many staff use the app, and which phones (Android or iPhone)? Should the app be in **BM**, English or both?
17. Should staff be able to see full IC numbers, or only admins?
18. Who should get overdue and new-booking alerts: all staff, the person on duty, or the owner?
19. Do you need a signed **rental agreement** (e-signature on the phone at handover) in Phase 1?

**Tech**

20. Billplz OK (vs ToyyibPay)? Twilio WhatsApp OK, or would you consider Meta's WhatsApp Cloud API directly (cheaper)?
21. Do you already have Vercel, Supabase or Twilio accounts, or should the plan include setting them up (you create accounts and enter keys yourself)?

---

## Verification of this plan

Once you approve and I copy it to `PLAN.md`, each phase's acceptance criteria above are the checks. Phase 0 starts only when you say go.
