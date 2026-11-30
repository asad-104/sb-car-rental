-- Extensions used across the schema.
-- btree_gist: lets the bookings exclusion constraint combine `car_id =` with `tstzrange &&` (Phase 1).
create extension if not exists btree_gist with schema extensions;
