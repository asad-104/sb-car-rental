-- Phase 0: profiles, roles, the JWT role hook and RLS.
-- Run with `pnpm db:test` (needs the local stack: `pnpm db:start`).
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

-- ---------------------------------------------------------------------------
-- Fixtures: three users, created the way Auth creates them.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-4111-a111-111111111111', 'cust-a@test.local', '{"full_name":"Cust A"}'),
  ('22222222-2222-4222-a222-222222222222', 'cust-b@test.local', '{}'),
  ('33333333-3333-4333-a333-333333333333', 'staff@test.local',  '{}'),
  ('44444444-4444-4444-a444-444444444444', 'admin@test.local',  '{}');

update public.profiles set role = 'staff' where id = '33333333-3333-4333-a333-333333333333';
update public.profiles set role = 'admin' where id = '44444444-4444-4444-a444-444444444444';

-- Helper: act as a user with the given claims (what PostgREST does per request).
create function pg_temp.act_as(p_uid uuid, p_role text, p_aal text default 'aal1')
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated', 'user_role', p_role, 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
grant execute on function pg_temp.act_as(uuid, text, text) to authenticated, anon;

-- ---------------------------------------------------------------------------
-- 1. New users get a customer profile
-- ---------------------------------------------------------------------------
select is(
  (select role::text from public.profiles where id = '11111111-1111-4111-a111-111111111111'),
  'customer', 'new auth user gets a customer profile');
select is(
  (select full_name from public.profiles where id = '11111111-1111-4111-a111-111111111111'),
  'Cust A', 'full_name copied from sign-up metadata');

-- ---------------------------------------------------------------------------
-- 2. Auth hook adds user_role
-- ---------------------------------------------------------------------------
select is(
  public.custom_access_token_hook('{"user_id":"33333333-3333-4333-a333-333333333333","claims":{"sub":"x"}}') -> 'claims' ->> 'user_role',
  'staff', 'hook adds staff role claim');
select is(
  public.custom_access_token_hook('{"user_id":"11111111-1111-4111-a111-111111111111","claims":{}}') -> 'claims' ->> 'user_role',
  'customer', 'hook adds customer role claim');
select is(
  public.custom_access_token_hook('{"user_id":"33333333-3333-4333-a333-333333333333","claims":{"sub":"x"}}') -> 'claims' ->> 'sub',
  'x', 'hook keeps existing claims');

update public.profiles set is_active = false where id = '33333333-3333-4333-a333-333333333333';
select is(
  public.custom_access_token_hook('{"user_id":"33333333-3333-4333-a333-333333333333","claims":{}}') -> 'claims' ->> 'user_role',
  'customer', 'deactivated staff lose staff role in new tokens');
update public.profiles set is_active = true where id = '33333333-3333-4333-a333-333333333333';

select ok(
  not has_function_privilege('authenticated', 'public.custom_access_token_hook(jsonb)', 'execute'),
  'signed-in users cannot call the hook');
select ok(
  not has_function_privilege('anon', 'public.custom_access_token_hook(jsonb)', 'execute'),
  'anonymous users cannot call the hook');

-- ---------------------------------------------------------------------------
-- 3. RLS: who can read what
-- ---------------------------------------------------------------------------
reset role; select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
select results_eq(
  'select id from public.profiles',
  $$values ('11111111-1111-4111-a111-111111111111'::uuid)$$,
  'customer sees only their own profile');

reset role; select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select is(
  (select count(*)::int from public.profiles where id in (
    '11111111-1111-4111-a111-111111111111', '22222222-2222-4222-a222-222222222222',
    '33333333-3333-4333-a333-333333333333', '44444444-4444-4444-a444-444444444444')),
  4, 'staff see all profiles, not just their own');
reset role;

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok('select count(*) from public.profiles', '42501', null, 'anonymous users cannot read profiles');
reset role;

-- ---------------------------------------------------------------------------
-- 4. RLS: what customers can change
-- ---------------------------------------------------------------------------
reset role; select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
select lives_ok(
  $$update public.profiles set full_name = 'New Name', locale = 'ar' where id = '11111111-1111-4111-a111-111111111111'$$,
  'customer can edit own name and language');
select throws_ok(
  $$update public.profiles set role = 'admin' where id = '11111111-1111-4111-a111-111111111111'$$,
  '42501', null, 'customer cannot change own role');
select throws_ok(
  $$update public.profiles set is_active = false where id = '11111111-1111-4111-a111-111111111111'$$,
  '42501', null, 'customer cannot change is_active');

update public.profiles set full_name = 'Hacked' where id = '22222222-2222-4222-a222-222222222222';
reset role;
select is(
  (select full_name from public.profiles where id = '22222222-2222-4222-a222-222222222222'),
  null, 'customer cannot edit another customer''s profile');
select is(
  (select full_name from public.profiles where id = '11111111-1111-4111-a111-111111111111'),
  'New Name', 'own edit was saved');

reset role; select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
select throws_ok(
  $$insert into public.profiles (id) values (gen_random_uuid())$$,
  '42501', null, 'users cannot insert profiles directly');
select throws_ok(
  $$delete from public.profiles where id = '11111111-1111-4111-a111-111111111111'$$,
  '42501', null, 'users cannot delete profiles');
reset role;

-- ---------------------------------------------------------------------------
-- 5. set_user_role: admin with MFA only
-- ---------------------------------------------------------------------------
reset role; select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff', 'aal2');
select throws_ok(
  $$select public.set_user_role('22222222-2222-4222-a222-222222222222', 'staff')$$,
  '42501', null, 'staff cannot change roles');

reset role; select pg_temp.act_as('44444444-4444-4444-a444-444444444444', 'admin', 'aal1');
select throws_ok(
  $$select public.set_user_role('22222222-2222-4222-a222-222222222222', 'staff')$$,
  '42501', null, 'admin without MFA cannot change roles');

reset role; select pg_temp.act_as('44444444-4444-4444-a444-444444444444', 'admin', 'aal2');
select lives_ok(
  $$select public.set_user_role('22222222-2222-4222-a222-222222222222', 'staff')$$,
  'admin with MFA can promote a customer to staff');
select throws_ok(
  $$select public.set_user_role('44444444-4444-4444-a444-444444444444', 'staff')$$,
  '42501', null, 'admin cannot demote themselves');
reset role;

select * from finish();
rollback;
