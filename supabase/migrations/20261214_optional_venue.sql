-- Afterset: make the venue optional on events (Dec 2026).
-- Run once in the Supabase SQL Editor. Safe to run again. No existing rows change.
--
-- Before: every event needed a venue_id, so logging a show meant naming a venue.
-- After:  venue_id may be null; the event then stores its own city and country.
--         Events with a venue keep using the venue's city, exactly as before.
--
-- The app works before this runs too: it stores a city-only show against a
-- stand-in venue row whose id starts with "city-", and reads it back as a show
-- without a venue. After this runs, new shows are stored without stand-ins.

alter table public.events alter column venue_id drop not null;
alter table public.events add column if not exists city text;
alter table public.events add column if not exists country text;
alter table public.events add column if not exists country_code text;
alter table public.events add column if not exists lat double precision;
alter table public.events add column if not exists lng double precision;
