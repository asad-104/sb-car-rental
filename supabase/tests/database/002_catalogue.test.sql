-- Phase 1: settings, cars, car photos and who can change them.
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

insert into auth.users (id, email) values
  ('11111111-1111-4111-a111-111111111111', 'cust@test.local'),
  ('33333333-3333-4333-a333-333333333333', 'staff@test.local'),
  ('44444444-4444-4444-a444-444444444444', 'admin@test.local');
update public.profiles set role = 'staff' where id = '33333333-3333-4333-a333-333333333333';
update public.profiles set role = 'admin' where id = '44444444-4444-4444-a444-444444444444';

create function pg_temp.act_as(p_uid uuid, p_role text, p_aal text default 'aal1')
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated', 'user_role', p_role, 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
grant execute on function pg_temp.act_as(uuid, text, text) to authenticated, anon;

create function pg_temp.as_anon()
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
end;
$$;
grant execute on function pg_temp.as_anon() to authenticated, anon;

-- Two fixture cars: one active, one retired.
insert into public.cars (id, plate, make, model, year, transmission, seats,
                         daily_rate_sen, security_deposit_sen, late_fee_per_hour_sen, is_active)
values
  ('c0000000-0000-4000-a000-000000000001', 'TST 1', 'Perodua', 'Myvi', 2023, 'auto', 5, 12000, 20000, 1500, true),
  ('c0000000-0000-4000-a000-000000000002', 'TST 2', 'Proton', 'Saga', 2019, 'manual', 5, 9000, 15000, 1000, false);

-- ---------------------------------------------------------------------------
-- 1. Defaults
-- ---------------------------------------------------------------------------
select is((select count(*)::int from public.settings), 1, 'exactly one settings row');
select is((select min_age from public.settings), 18, 'minimum age defaults to 18');
select is((select late_grace_min from public.settings), 60, 'late grace defaults to 60 min');
select ok((select count(*) from public.branches) >= 1, 'the branch exists');

-- ---------------------------------------------------------------------------
-- 2. What visitors and customers see
-- ---------------------------------------------------------------------------
reset role; select pg_temp.as_anon();
select results_eq(
  $$select id from public.car_catalogue where id in ('c0000000-0000-4000-a000-000000000001', 'c0000000-0000-4000-a000-000000000002')$$,
  $$values ('c0000000-0000-4000-a000-000000000001'::uuid)$$,
  'visitors see active cars only in the catalogue');
select throws_ok('select count(*) from public.cars', '42501', null, 'visitors cannot read the cars table');
select is((public.public_settings() ->> 'min_age')::int, 18, 'visitors can read the public settings');

reset role; select pg_temp.act_as('11111111-1111-4111-a111-111111111111', 'customer');
select is((select count(*)::int from public.cars), 0, 'customers see no rows in the cars table');
select is((select count(*)::int from public.settings), 0, 'customers cannot read internal settings');
select throws_ok(
  $$insert into public.cars (plate, make, model, year, transmission, seats, daily_rate_sen, security_deposit_sen, late_fee_per_hour_sen)
    values ('ABC 1', 'X', 'Y', 2020, 'auto', 5, 100, 0, 0)$$,
  '42501', null, 'customers cannot add cars');

-- ---------------------------------------------------------------------------
-- 3. Staff add and edit cars
-- ---------------------------------------------------------------------------
reset role; select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select is((select count(*)::int from public.cars where plate like 'TST %'), 2, 'staff see all cars, incl. retired');
select lives_ok(
  $$insert into public.cars (id, plate, make, model, year, transmission, seats, daily_rate_sen, security_deposit_sen, late_fee_per_hour_sen)
    values ('c0000000-0000-4000-a000-000000000003', '  wxy   1234 ', 'Honda', 'City', 2022, 'auto', 5, 15000, 30000, 2000)$$,
  'staff can add a car');
reset role;
select is((select plate from public.cars where id = 'c0000000-0000-4000-a000-000000000003'), 'WXY 1234',
  'plate is tidied and upper-cased');
select is((select created_by from public.cars where id = 'c0000000-0000-4000-a000-000000000003'),
  '33333333-3333-4333-a333-333333333333'::uuid, 'the car records who added it');
select ok((select branch_id is not null from public.cars where id = 'c0000000-0000-4000-a000-000000000003'),
  'the car is placed in the branch automatically');

reset role; select pg_temp.act_as('33333333-3333-4333-a333-333333333333', 'staff');
select lives_ok(
  $$update public.cars set colour = 'Red', odometer_km = 1200 where id = 'c0000000-0000-4000-a000-000000000001'$$,
  'staff can edit car details');
select throws_ok(
  $$update public.cars set daily_rate_sen = 1 where id = 'c0000000-0000-4000-a000-000000000001'$$,
  '42501', null, 'staff cannot change a price directly');
select throws_ok(
  $$update public.cars set status = 'on_rent' where id = 'c0000000-0000-4000-a000-000000000001'$$,
  '42501', null, 'staff cannot change car status directly');
select throws_ok(
  $$select public.set_car_pricing('c0000000-0000-4000-a000-000000000001', 1, 1, 1)$$,
  '42501', null, 'staff cannot change prices through the admin RPC');

-- ---------------------------------------------------------------------------
-- 4. Admin-only changes need MFA
-- ---------------------------------------------------------------------------
reset role; select pg_temp.act_as('44444444-4444-4444-a444-444444444444', 'admin', 'aal1');
select throws_ok(
  $$select public.set_car_pricing('c0000000-0000-4000-a000-000000000001', 13000, 20000, 1500)$$,
  '42501', null, 'admin without MFA cannot change prices');

reset role; select pg_temp.act_as('44444444-4444-4444-a444-444444444444', 'admin', 'aal2');
select lives_ok(
  $$select public.set_car_pricing('c0000000-0000-4000-a000-000000000001', 13000, 20000, 1500)$$,
  'admin with MFA can change prices');
select lives_ok(
  $$select public.update_settings('{"force_manual_approval": true}')$$,
  'admin with MFA can change settings');
select throws_ok(
  $$select public.update_settings('{"bogus": 1}')$$,
  '22023', null, 'unknown settings are refused');
reset role;
select is((select daily_rate_sen from public.cars where id = 'c0000000-0000-4000-a000-000000000001'),
  13000::bigint, 'the new price was saved');

select * from finish();
rollback;
