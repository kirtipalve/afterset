-- Afterset schema v2 for Supabase (PostgreSQL).
-- Paste the whole file into the Supabase SQL Editor and run it. Safe to run again.
--
-- Modelling notes
--  * events       = the thing on the calendar (concert, festival, DJ set, rave, gig)
--  * performances = one artist on one event (festival sets live here too)
--  * attendances  = a user going to an event. UNIQUE (user_id, event_id) means a
--                   three-day festival is one entry and can't be counted twice.
--  * attendance_performances = the sets the user actually saw. Artist stats use
--                   only these rows, never the full lineup.
--  * artists, venues, events, performances are a shared catalogue: anyone can
--    read them, signed-in users can add to them, only the creator can edit a row.

create extension if not exists "pgcrypto";

-- Profiles ------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users on delete cascade,
  username     text unique not null check (username ~ '^[a-z0-9_]{3,30}$'),
  display_name text not null default '',
  bio          text not null default '',
  avatar_url   text,
  home_city    text not null default '',
  pronouns     text,
  favourites   text[] not null default '{}',   -- up to four attendance ids
  is_public    boolean not null default true,
  onboarded    boolean not null default false,
  created_at   timestamptz not null default now()
);
alter table public.profiles add column if not exists onboarded boolean not null default false;

-- Shared catalogue ------------------------------------------------------------
create table if not exists public.artists (
  id           text primary key,
  name         text not null,
  genre        text not null,
  subgenres    text[] not null default '{}',
  genre_tags   text[] not null default '{}',            -- original tags behind the genre
  genre_source text check (genre_source is null or genre_source in ('user', 'musicbrainz', 'lastfm', 'none')),
  genre_checked_at timestamptz,
  origin       text,
  image_url    text,
  hue          int not null default 0,
  external_ids jsonb not null default '{}',
  created_by   uuid references auth.users on delete set null default auth.uid()
);

create table if not exists public.venues (
  id           text primary key,
  name         text not null,
  city         text not null,
  country      text not null,
  country_code text not null,
  lat          double precision not null,
  lng          double precision not null,
  capacity     int,
  created_by   uuid references auth.users on delete set null default auth.uid()
);

create table if not exists public.events (
  id         text primary key,
  name       text not null,
  type       text not null check (type in ('concert','festival','dj_set','rave','gig')),
  venue_id   text references public.venues,        -- optional: a show can be logged with just a city
  city         text,                                -- the show's own place, used when venue_id is null
  country      text,
  country_code text,
  lat          double precision,
  lng          double precision,
  start_date date not null,
  end_date   date,
  tour       text,
  image_url  text,
  hue        int not null default 0,
  source     text not null default 'manual',
  created_by uuid references auth.users on delete set null default auth.uid()
);

-- Optional venue (Dec 2026). Existing rows keep their venue; new rows may store only a city.
alter table public.events alter column venue_id drop not null;
alter table public.events add column if not exists city text;
alter table public.events add column if not exists country text;
alter table public.events add column if not exists country_code text;
alter table public.events add column if not exists lat double precision;
alter table public.events add column if not exists lng double precision;

create table if not exists public.performances (
  id           text primary key,
  event_id     text not null references public.events on delete cascade,
  artist_id    text not null references public.artists,
  day          int,
  stage        text,
  start_time   text,
  is_headliner boolean not null default false,
  created_by   uuid references auth.users on delete set null default auth.uid(),
  unique (event_id, artist_id)
);
alter table public.performances add column if not exists created_by uuid references auth.users on delete set null default auth.uid();

-- Personal data -------------------------------------------------------------
create table if not exists public.friends (
  id      text primary key,
  user_id uuid not null references auth.users on delete cascade,
  name    text not null,
  handle  text,
  hue     int not null default 0
);

create table if not exists public.attendances (
  id             text primary key,
  user_id        uuid not null references auth.users on delete cascade,
  event_id       text not null references public.events,
  status         text not null default 'attended' check (status in ('attended','planned')),
  ticket         jsonb,
  liked          boolean not null default false,
  tags           text[] not null default '{}',
  set_notes      jsonb not null default '{}',   -- { performance_id: { rating, note } }
  cover_photo_id text,
  created_at     timestamptz not null default now(),
  unique (user_id, event_id)
);
alter table public.attendances add column if not exists liked boolean not null default false;
alter table public.attendances add column if not exists tags text[] not null default '{}';
alter table public.attendances add column if not exists set_notes jsonb not null default '{}';
alter table public.attendances add column if not exists cover_photo_id text;

create table if not exists public.attendance_performances (
  attendance_id  text not null references public.attendances on delete cascade,
  performance_id text not null references public.performances on delete cascade,
  primary key (attendance_id, performance_id)
);

create table if not exists public.attendance_friends (
  attendance_id text not null references public.attendances on delete cascade,
  friend_id     text not null references public.friends on delete cascade,
  primary key (attendance_id, friend_id)
);

create table if not exists public.reviews (
  id               text primary key,
  attendance_id    text unique not null references public.attendances on delete cascade,
  rating           numeric(2,1) check (rating between 0.5 and 5 and (rating * 2) = floor(rating * 2)),
  body             text,
  favourite_moment text,
  favourite_song   text,
  created_at       timestamptz not null default now()
);

create table if not exists public.photos (
  id            text primary key,
  attendance_id text not null references public.attendances on delete cascade,
  url           text,
  art_seed      int,
  caption       text,
  -- 'fit': a Fit Check outfit photo. Null: a photo of the show.
  kind          text check (kind is null or kind = 'fit')
);

create table if not exists public.bucket_list (
  id        text primary key,
  user_id   uuid not null references auth.users on delete cascade,
  artist_id text not null references public.artists,
  note      text,
  priority  int not null default 2 check (priority between 1 and 3),
  added_at  date not null default current_date,
  unique (user_id, artist_id)
);

create table if not exists public.lists (
  id          text primary key,
  user_id     uuid not null references auth.users on delete cascade,
  slug        text not null,
  title       text not null,
  description text,
  ranked      boolean not null default true,
  is_public   boolean not null default true,
  items       jsonb not null default '[]',      -- [{ attendanceId, note }], in order
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, slug)
);

create index if not exists attendances_user_idx on public.attendances (user_id);
create index if not exists performances_event_idx on public.performances (event_id);
create index if not exists lists_user_idx on public.lists (user_id);

-- Helpers ---------------------------------------------------------------------
create or replace function public.is_public_user(uid uuid) returns boolean
  language sql stable security definer set search_path = public as
  $$ select coalesce((select is_public from public.profiles where id = uid), false) $$;

create or replace function public.owns_attendance(aid text) returns boolean
  language sql stable security definer set search_path = public as
  $$ select exists (select 1 from public.attendances where id = aid and user_id = auth.uid()) $$;

create or replace function public.attendance_visible(aid text) returns boolean
  language sql stable security definer set search_path = public as
  $$ select exists (select 1 from public.attendances a where a.id = aid and (a.user_id = auth.uid() or public.is_public_user(a.user_id))) $$;

-- True when nobody else has this username (private profiles included).
create or replace function public.username_available(name text) returns boolean
  language sql stable security definer set search_path = public as
  $$ select not exists (select 1 from public.profiles where username = lower(name) and id is distinct from auth.uid()) $$;
grant execute on function public.username_available(text) to anon, authenticated;

-- Row level security ------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','artists','venues','events','performances','friends','attendances',
                           'attendance_performances','attendance_friends','reviews','photos','bucket_list','lists'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- profiles
drop policy if exists "profiles readable when public or own" on public.profiles;
drop policy if exists "profiles insert own" on public.profiles;
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles readable when public or own" on public.profiles for select using (is_public or id = auth.uid());
create policy "profiles insert own" on public.profiles for insert with check (id = auth.uid());
create policy "profiles update own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- catalogue: read by anyone, add when signed in, edit only your own rows
do $$
declare t text;
begin
  foreach t in array array['artists','venues','events','performances'] loop
    execute format('drop policy if exists "%1$s readable" on public.%1$I', t);
    execute format('drop policy if exists "%1$s insert authed" on public.%1$I', t);
    execute format('drop policy if exists "%1$s update authed" on public.%1$I', t);
    execute format('drop policy if exists "%1$s update own" on public.%1$I', t);
    execute format('create policy "%1$s readable" on public.%1$I for select using (true)', t);
    execute format('create policy "%1$s insert authed" on public.%1$I for insert to authenticated with check (created_by = auth.uid())', t);
    execute format('create policy "%1$s update own" on public.%1$I for update to authenticated using (created_by = auth.uid()) with check (created_by = auth.uid())', t);
  end loop;
end $$;

-- personal tables keyed by user_id
do $$
declare t text;
begin
  foreach t in array array['friends','attendances','bucket_list'] loop
    execute format('drop policy if exists "%1$s read" on public.%1$I', t);
    execute format('drop policy if exists "%1$s write" on public.%1$I', t);
    execute format('create policy "%1$s read" on public.%1$I for select using (user_id = auth.uid() or public.is_public_user(user_id))', t);
    execute format('create policy "%1$s write" on public.%1$I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- lists: private lists are only visible to their owner
drop policy if exists "lists read" on public.lists;
drop policy if exists "lists write" on public.lists;
create policy "lists read" on public.lists for select using (user_id = auth.uid() or (is_public and public.is_public_user(user_id)));
create policy "lists write" on public.lists for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- personal tables keyed by attendance_id
do $$
declare t text;
begin
  foreach t in array array['attendance_performances','attendance_friends','reviews','photos'] loop
    execute format('drop policy if exists "%1$s read" on public.%1$I', t);
    execute format('drop policy if exists "%1$s write" on public.%1$I', t);
    execute format('create policy "%1$s read" on public.%1$I for select using (public.attendance_visible(attendance_id))', t);
    execute format('create policy "%1$s write" on public.%1$I for all using (public.owns_attendance(attendance_id)) with check (public.owns_attendance(attendance_id))', t);
  end loop;
end $$;

-- Photo storage ---------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('photos', 'photos', true) on conflict (id) do nothing;
drop policy if exists "photos public read" on storage.objects;
drop policy if exists "photos upload own folder" on storage.objects;
drop policy if exists "photos update own" on storage.objects;
drop policy if exists "photos delete own" on storage.objects;
create policy "photos public read" on storage.objects for select using (bucket_id = 'photos');
create policy "photos upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "photos update own" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "photos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
