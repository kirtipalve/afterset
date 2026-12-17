-- Afterset: cache automatic genre lookups on artists (Dec 2026).
-- Run once in the Supabase SQL Editor. Safe to run again. No existing rows change.
--
-- genre            stays the normalised primary genre ("House", "Techno", … "Other", "Unknown").
-- genre_tags       the original tags it was chosen from (MusicBrainz or Last.fm), most relevant first.
-- genre_source     user | musicbrainz | lastfm | none (looked up, nothing reliable found).
--                  "user" marks a correction; lookups never overwrite it.
-- genre_checked_at when the lookup ran; misses are retried after 30 days.
--
-- The app works before this runs too: genres are still saved, and lookups are cached in the
-- browser instead of the database.

alter table public.artists add column if not exists genre_tags text[] not null default '{}';
alter table public.artists add column if not exists genre_source text;
alter table public.artists add column if not exists genre_checked_at timestamptz;

do $$ begin
  alter table public.artists add constraint artists_genre_source_check
    check (genre_source is null or genre_source in ('user', 'musicbrainz', 'lastfm', 'none'));
exception when duplicate_object then null;
end $$;
