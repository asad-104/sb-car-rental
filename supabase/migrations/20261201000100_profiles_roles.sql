-- Phase 0: user profiles, roles, the JWT role claim, and RLS.
--
-- How roles work
--   * Every auth user gets a row in public.profiles (trigger below). New users are customers.
--   * A Custom Access Token Auth Hook copies profiles.role into every JWT as `user_role`.
--   * RLS policies call public.auth_role(), which reads that claim (no table lookup per row).
--   * A role change takes effect at the user's next token refresh (at most jwt_expiry = 1 h).
--     Deactivating staff must also sign them out (staff management, Phase 1).
--   * Only an admin who has passed MFA (aal2) can change roles, via public.set_user_role().

create type public.app_role as enum ('customer', 'staff', 'admin');
create type public.app_locale as enum ('en', 'ar');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null default 'customer',
  full_name text check (char_length(full_name) <= 200),
  phone text check (char_length(phone) <= 32),
  email text,
  locale public.app_locale not null default 'en',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'One row per auth user. role drives RLS through the user_role JWT claim.';

create index profiles_role_idx on public.profiles (role) where role <> 'customer';

-- ---------------------------------------------------------------------------
-- updated_at helper (reused by later tables)
-- ---------------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Create a profile for every new auth user (always as customer).
-- ---------------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    new.email,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.phone, nullif(new.raw_user_meta_data ->> 'phone', ''))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Custom Access Token Auth Hook: adds `user_role` to the JWT.
-- Deactivated users get `customer`, which removes all staff access.
-- ---------------------------------------------------------------------------
create function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_role public.app_role;
  v_active boolean;
  v_claims jsonb;
begin
  select p.role, p.is_active
    into v_role, v_active
    from public.profiles p
   where p.id = (event ->> 'user_id')::uuid;

  if v_role is null or not coalesce(v_active, false) then
    v_role := 'customer';
  end if;

  v_claims := coalesce(event -> 'claims', '{}'::jsonb);
  v_claims := jsonb_set(v_claims, '{user_role}', to_jsonb(v_role::text));
  return jsonb_set(event, '{claims}', v_claims);
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;
grant select (id, role, is_active) on public.profiles to supabase_auth_admin;

-- ---------------------------------------------------------------------------
-- Role helpers for RLS
-- ---------------------------------------------------------------------------

-- The caller's role from the JWT, or null for anonymous requests.
create function public.auth_role()
returns public.app_role
language sql
stable
set search_path = ''
as $$
  select case
    when auth.uid() is null then null
    else coalesce(nullif(auth.jwt() ->> 'user_role', '')::public.app_role, 'customer')
  end;
$$;

create function public.is_staff()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(public.auth_role() in ('staff', 'admin'), false);
$$;

-- Admin who has completed MFA in this session. Required for admin-only writes.
create function public.is_admin_mfa()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(public.auth_role() = 'admin' and auth.jwt() ->> 'aal' = 'aal2', false);
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;

-- Users never insert or delete profiles directly; the trigger and cascade do that.
revoke insert, delete, truncate on public.profiles from anon, authenticated;
revoke all on public.profiles from anon;
-- Users may only edit their own name, phone and language. role / is_active / email are not editable.
revoke update on public.profiles from authenticated;
grant update (full_name, phone, locale) on public.profiles to authenticated;

create policy "profiles: read own"
on public.profiles for select
to authenticated
using (id = (select auth.uid()));

create policy "profiles: staff read all"
on public.profiles for select
to authenticated
using ((select public.is_staff()));

create policy "profiles: update own"
on public.profiles for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "profiles: auth hook reads roles"
on public.profiles for select
to supabase_auth_admin
using (true);

-- ---------------------------------------------------------------------------
-- Admin RPC: change a user's role (audited in Phase 1 once audit_log exists).
-- ---------------------------------------------------------------------------
create function public.set_user_role(p_user_id uuid, p_role public.app_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin_mfa() then
    raise exception 'Only an admin with MFA can change roles' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() and p_role <> 'admin' then
    raise exception 'Admins cannot remove their own admin role' using errcode = '42501';
  end if;

  update public.profiles set role = p_role where id = p_user_id;
  if not found then
    raise exception 'User % not found', p_user_id using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.set_user_role(uuid, public.app_role) from anon, public;
grant execute on function public.set_user_role(uuid, public.app_role) to authenticated;
