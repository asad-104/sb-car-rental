-- LOCAL DEVELOPMENT ONLY. Runs on `supabase db reset`; never applied to hosted projects.
--
-- Test accounts (password for all: sb-local-dev-only):
--   admin@sb.test     admin    (staff app; enrol TOTP on first admin action)
--   staff@sb.test     staff    (staff app)
--   customer@sb.test  customer (customer site)

do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('00000000-0000-4000-a000-000000000001'::uuid, 'admin@sb.test',    'Owner Admin',   'admin'::public.app_role),
      ('00000000-0000-4000-a000-000000000002'::uuid, 'staff@sb.test',    'Yard Staff',    'staff'::public.app_role),
      ('00000000-0000-4000-a000-000000000003'::uuid, 'customer@sb.test', 'Test Customer', 'customer'::public.app_role)
    ) as t(id, email, full_name, role)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('sb-local-dev-only', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', u.full_name),
      now(), now(), '', '', '', ''
    );

    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), u.id, u.id::text, 'email',
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
      now(), now(), now()
    );

    update public.profiles set role = u.role where id = u.id;
  end loop;
end;
$$;

-- Demo cars (local only). Prices in sen: 12000 = RM 120.
insert into public.cars (plate, make, model, year, transmission, seats, colour,
                         daily_rate_sen, security_deposit_sen, late_fee_per_hour_sen, odometer_km)
values
  ('VKA 1201', 'Perodua', 'Myvi',   2023, 'auto',   5, 'White',  12000, 20000, 1500, 18200),
  ('WTB 3380', 'Perodua', 'Axia',   2024, 'auto',   5, 'Red',     9000, 15000, 1000,  6400),
  ('BQP 772',  'Proton',  'Saga',   2021, 'manual', 5, 'Silver',  8500, 15000, 1000, 52100),
  ('VJH 5521', 'Proton',  'X50',    2023, 'auto',   5, 'Grey',   19000, 30000, 2500, 21900),
  ('WVF 9034', 'Honda',   'City',   2022, 'auto',   5, 'Blue',   16000, 30000, 2000, 33400),
  ('VMN 4410', 'Toyota',  'Veloz',  2023, 'auto',   7, 'Black',  22000, 40000, 3000, 14800),
  ('BRS 2207', 'Perodua', 'Alza',   2022, 'auto',   7, 'White',  17000, 30000, 2000, 40250);
