-- Phase 1: what a customer gives before booking: their details, and photos of their passport, driving licence
-- and (for a licence from abroad) International Driving Permit.
--
-- Owner decisions (PLAN.md section 0): everyone shows a passport, Malaysians too; minimum age 18; no minimum
-- licence years; a licence issued outside Malaysia needs an IDP, else the booking is flagged for staff.
--
-- Who can do what
--   * A customer reads and writes only their own details and documents; they cannot block or unblock themselves.
--   * Staff read everyone's (to check them at the counter); documents are seen through short-lived signed URLs.
--   * Document photos live in the private `kyc` bucket under {user_id}/; nobody deletes them from the app
--     (the retention purge is a scheduled job, PLAN.md section 7).

create type public.doc_kind as enum ('passport', 'licence_front', 'licence_back', 'idp');

create table public.customer_profiles (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  passport_number text not null check (passport_number ~ '^[A-Z0-9]{5,20}$'),
  nationality text not null check (char_length(nationality) between 2 and 60),
  date_of_birth date not null check (date_of_birth between date '1900-01-01' and current_date),
  passport_expiry date not null,
  licence_expiry date not null,
  licence_foreign boolean not null default false,
  blocked boolean not null default false,
  terms_version text,
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.customer_profiles is 'Booking details a customer gives once. Staff compare them with the documents at pick-up.';
comment on column public.customer_profiles.licence_foreign is 'Licence issued outside Malaysia: an IDP upload is then expected.';

create trigger customer_profiles_set_updated_at
before update on public.customer_profiles
for each row execute function public.set_updated_at();

-- Passport numbers are stored upper-case without spaces, however they were typed.
create function public.customer_profiles_tidy()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.passport_number := upper(regexp_replace(new.passport_number, '[^A-Za-z0-9]', '', 'g'));
  new.nationality := trim(new.nationality);
  return new;
end;
$$;

create trigger customer_profiles_tidy
before insert or update of passport_number, nationality on public.customer_profiles
for each row execute function public.customer_profiles_tidy();

create table public.customer_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind public.doc_kind not null,
  storage_path text not null unique,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint customer_documents_in_own_folder check (storage_path like user_id::text || '/%')
);

comment on table public.customer_documents is 'Photos of passport, licence and IDP in the private kyc bucket. deleted_at is set by the retention purge.';

create index customer_documents_user_idx on public.customer_documents (user_id, kind, created_at desc) where deleted_at is null;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.customer_profiles enable row level security;
alter table public.customer_documents enable row level security;

revoke all on public.customer_profiles, public.customer_documents from anon, authenticated;

grant select on public.customer_profiles to authenticated;
grant insert (passport_number, nationality, date_of_birth, passport_expiry, licence_expiry, licence_foreign, terms_version, terms_accepted_at)
  on public.customer_profiles to authenticated;
grant update (passport_number, nationality, date_of_birth, passport_expiry, licence_expiry, licence_foreign, terms_version, terms_accepted_at)
  on public.customer_profiles to authenticated;

create policy "customer_profiles: read own" on public.customer_profiles for select to authenticated
using (user_id = (select auth.uid()));
create policy "customer_profiles: staff read all" on public.customer_profiles for select to authenticated
using ((select public.is_staff()));
create policy "customer_profiles: add own" on public.customer_profiles for insert to authenticated
with check (user_id = (select auth.uid()));
create policy "customer_profiles: edit own" on public.customer_profiles for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.customer_documents to authenticated;
grant insert (kind, storage_path) on public.customer_documents to authenticated;

create policy "customer_documents: read own" on public.customer_documents for select to authenticated
using (user_id = (select auth.uid()));
create policy "customer_documents: staff read all" on public.customer_documents for select to authenticated
using ((select public.is_staff()));
create policy "customer_documents: add own" on public.customer_documents for insert to authenticated
with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Storage: private bucket. Path {user_id}/{file}. 8 MB; photos or PDF.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kyc', 'kyc', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy "kyc: upload to own folder" on storage.objects for insert to authenticated
with check (bucket_id = 'kyc' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "kyc: read own" on storage.objects for select to authenticated
using (bucket_id = 'kyc' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "kyc: staff read" on storage.objects for select to authenticated
using (bucket_id = 'kyc' and (select public.is_staff()));
