-- Signed-in users could not read public.profiles on hosted Supabase ("permission denied for table profiles").
--
-- The Phase 0 migration revoked writes and granted column updates, but never granted SELECT: it relied on the
-- default privileges the local stack gives to `authenticated` on new tables. Newer hosted projects do not give
-- those defaults, so the staff app could not read a name, and the customer site could not read the signed-in
-- customer's own profile. Every other public table already grants what it needs explicitly.
--
-- Which rows each person sees is still decided by RLS: "profiles: read own" and "profiles: staff read all".

grant select on public.profiles to authenticated;
