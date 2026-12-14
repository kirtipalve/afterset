-- Afterset social v2 (Dec 2026): following, follow requests, blocking, username search and
-- companion tags ("went with" another Afterset user).
-- Run once in the Supabase SQL Editor, after schema.sql and 20261214_optional_venue.sql.
-- Safe to run again. Existing rows are not changed.
--
-- Rules, all enforced here rather than in the app:
--  * Who can see a person's profile, shows, reviews, photos and lists (can_view_user):
--    the person themselves; anyone, if the profile is public; approved followers, if it is
--    private; never anyone on either side of a block.
--  * Follows, blocks and tags are only written through the functions below (security definer).
--    The tables have no insert/update/delete policies, so direct writes are refused.
--  * A follow of a public profile is accepted at once; of a private one it is a pending request.
--  * Tagging someone never adds anything to their diary. A tag stays pending until the tagged
--    person accepts it; they can decline it or remove themselves later. One tag per person per entry.
--  * Pending follow requests and pending tags double as notifications; there is no feed.

-- Tables ------------------------------------------------------------------------
create table if not exists public.follows (
  follower_id  uuid not null references auth.users on delete cascade,
  following_id uuid not null references auth.users on delete cascade,
  status       text not null default 'accepted' check (status in ('pending', 'accepted')),
  created_at   timestamptz not null default now(),
  accepted_at  timestamptz,
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index if not exists follows_following_idx on public.follows (following_id, status, created_at desc);
create index if not exists follows_follower_idx on public.follows (follower_id, status, created_at desc);

create table if not exists public.blocks (
  blocker_id uuid not null references auth.users on delete cascade,
  blocked_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists blocks_blocked_idx on public.blocks (blocked_id);

create table if not exists public.companion_tags (
  id            uuid primary key default gen_random_uuid(),
  attendance_id text not null references public.attendances on delete cascade,
  tagger_id     uuid not null references auth.users on delete cascade,
  tagged_id     uuid not null references auth.users on delete cascade,
  status        text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'removed')),
  created_at    timestamptz not null default now(),
  responded_at  timestamptz,
  unique (attendance_id, tagged_id),
  check (tagger_id <> tagged_id)
);
create index if not exists companion_tags_tagged_idx on public.companion_tags (tagged_id, status, created_at desc);
create index if not exists companion_tags_attendance_idx on public.companion_tags (attendance_id);

-- Partial username search. pg_trgm lives in the "extensions" schema on Supabase.
do $$ begin
  create extension if not exists pg_trgm with schema extensions;
exception when others then null;
end $$;
do $$
declare s text;
begin
  select n.nspname into s from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'pg_trgm';
  if s is not null then
    execute format('create index if not exists profiles_username_trgm_idx on public.profiles using gin (username %I.gin_trgm_ops)', s);
  end if;
end $$;

alter table public.follows enable row level security;
alter table public.blocks enable row level security;
alter table public.companion_tags enable row level security;

drop policy if exists "follows read own" on public.follows;
drop policy if exists "blocks read own" on public.blocks;
drop policy if exists "companion tags read own" on public.companion_tags;
create policy "follows read own" on public.follows for select using (follower_id = auth.uid() or following_id = auth.uid());
create policy "blocks read own" on public.blocks for select using (blocker_id = auth.uid());
create policy "companion tags read own" on public.companion_tags for select using (tagger_id = auth.uid() or tagged_id = auth.uid());
revoke insert, update, delete on public.follows, public.blocks, public.companion_tags from anon, authenticated;

-- Visibility ----------------------------------------------------------------------
create or replace function public.is_blocked_between(a uuid, b uuid) returns boolean
  language sql stable security definer set search_path = public as
  $$ select exists (select 1 from public.blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)) $$;

-- Can the signed-in user (or a visitor) see this person's profile and diary?
create or replace function public.can_view_user(owner uuid) returns boolean
  language sql stable security definer set search_path = public as
  $$ select owner is not null and (
       coalesce(owner = auth.uid(), false)
       or (
         (auth.uid() is null or not public.is_blocked_between(auth.uid(), owner))
         and (
           public.is_public_user(owner)
           or (auth.uid() is not null and exists (
             select 1 from public.follows f where f.follower_id = auth.uid() and f.following_id = owner and f.status = 'accepted'))
         )
       )
     ) $$;

create or replace function public.attendance_visible(aid text) returns boolean
  language sql stable security definer set search_path = public as
  $$ select exists (select 1 from public.attendances a where a.id = aid and public.can_view_user(a.user_id)) $$;

-- How the signed-in user relates to someone: self, following, requested or none.
create or replace function public.relation_to(target uuid) returns text
  language sql stable security definer set search_path = public as
  $$ select case
       when auth.uid() is null then 'none'
       when target = auth.uid() then 'self'
       else coalesce((select case f.status when 'accepted' then 'following' else 'requested' end
                      from public.follows f where f.follower_id = auth.uid() and f.following_id = target), 'none')
     end $$;

create or replace function public.follows_me(target uuid) returns boolean
  language sql stable security definer set search_path = public as
  $$ select auth.uid() is not null and exists (
       select 1 from public.follows f where f.follower_id = target and f.following_id = auth.uid() and f.status = 'accepted') $$;

-- Replace the read policies so private profiles open up to approved followers and blocks apply.
drop policy if exists "profiles readable when public or own" on public.profiles;
drop policy if exists "profiles readable when visible" on public.profiles;
create policy "profiles readable when visible" on public.profiles for select using (public.can_view_user(id));

do $$
declare t text;
begin
  foreach t in array array['friends', 'attendances', 'bucket_list'] loop
    execute format('drop policy if exists "%1$s read" on public.%1$I', t);
    execute format('create policy "%1$s read" on public.%1$I for select using (public.can_view_user(user_id))', t);
  end loop;
end $$;

drop policy if exists "lists read" on public.lists;
create policy "lists read" on public.lists for select using (user_id = auth.uid() or (is_public and public.can_view_user(user_id)));
-- attendance_performances, attendance_friends, reviews and photos already read through attendance_visible().

-- A profile that becomes public accepts its pending follow requests.
create or replace function public.accept_requests_when_public() returns trigger
  language plpgsql security definer set search_path = public as
$$ begin
  if new.is_public and not coalesce(old.is_public, false) then
    update public.follows set status = 'accepted', accepted_at = now() where following_id = new.id and status = 'pending';
  end if;
  return new;
end $$;
drop trigger if exists profiles_public_accepts on public.profiles;
create trigger profiles_public_accepts after update of is_public on public.profiles
  for each row execute function public.accept_requests_when_public();

-- Search pattern helper: "%term%" with LIKE wildcards in the term escaped (usernames may contain _).
create or replace function public.like_contains(term text) returns text
  language sql immutable set search_path = public as
  $$ select '%' || replace(replace(replace(term, '\', '\\'), '%', '\%'), '_', '\_') || '%' $$;

create or replace function public.clean_handle(q text) returns text
  language sql immutable set search_path = public as
  $$ select lower(regexp_replace(trim(coalesce(q, '')), '^@+', '')) $$;

-- Profiles and search -----------------------------------------------------------------
-- Username-only search for signed-in users. Never matches names, taste or shows.
create or replace function public.search_users(q text, lim int default 20, off int default 0)
returns table (id uuid, username text, display_name text, avatar_url text, is_public boolean, relation text, follows_you boolean)
  language plpgsql stable security definer set search_path = public as
$$
#variable_conflict use_column
declare me uuid := auth.uid(); term text := public.clean_handle(q);
begin
  if me is null then raise exception 'Sign in to search for people' using errcode = '42501'; end if;
  if term = '' then return; end if;
  return query
    select p.id, p.username, p.display_name, p.avatar_url, p.is_public, public.relation_to(p.id), public.follows_me(p.id)
    from public.profiles p
    where p.onboarded and p.username like public.like_contains(term) escape '\'
      and not public.is_blocked_between(me, p.id)
    order by (p.username = term) desc, (left(p.username, length(term)) = term) desc, p.username
    limit least(greatest(coalesce(lim, 20), 1), 50) offset greatest(coalesce(off, 0), 0);
end $$;

-- What a profile page may show. Private profiles still show photo, name, username and counts,
-- so people can ask to follow; bio and everything else needs can_view. Someone who blocked
-- you looks like a missing profile.
create or replace function public.profile_summary(uname text)
returns table (id uuid, username text, display_name text, avatar_url text, bio text, is_public boolean, can_view boolean,
               relation text, follows_you boolean, followers int, following int, blocked boolean)
  language plpgsql stable security definer set search_path = public as
$$
#variable_conflict use_column
declare me uuid := auth.uid(); p public.profiles%rowtype; visible boolean;
begin
  select * into p from public.profiles pr where pr.username = public.clean_handle(uname);
  if not found then return; end if;
  if me is not null and p.id <> me and exists (select 1 from public.blocks b where b.blocker_id = p.id and b.blocked_id = me) then return; end if;
  visible := public.can_view_user(p.id);
  return query select p.id, p.username, p.display_name, p.avatar_url,
    case when visible then p.bio else null end, p.is_public, visible,
    public.relation_to(p.id), public.follows_me(p.id),
    (select count(*)::int from public.follows f where f.following_id = p.id and f.status = 'accepted'),
    (select count(*)::int from public.follows f where f.follower_id = p.id and f.status = 'accepted'),
    (me is not null and exists (select 1 from public.blocks b where b.blocker_id = me and b.blocked_id = p.id));
end $$;

-- Followers or following of someone you can see, optionally filtered by username. Paginated.
create or replace function public.list_follows(target uuid, which text, q text default '', lim int default 30, off int default 0)
returns table (id uuid, username text, display_name text, avatar_url text, is_public boolean, relation text, follows_you boolean)
  language plpgsql stable security definer set search_path = public as
$$
#variable_conflict use_column
declare me uuid := auth.uid(); term text := public.clean_handle(q);
begin
  if which not in ('followers', 'following') then raise exception 'Unknown list' using errcode = '22023'; end if;
  if not public.can_view_user(target) then raise exception 'This account is private' using errcode = '42501'; end if;
  return query
    select p.id, p.username, p.display_name, p.avatar_url, p.is_public, public.relation_to(p.id), public.follows_me(p.id)
    from public.follows f
    join public.profiles p on p.id = (case when which = 'followers' then f.follower_id else f.following_id end)
    where f.status = 'accepted'
      and (case when which = 'followers' then f.following_id else f.follower_id end) = target
      and (term = '' or p.username like public.like_contains(term) escape '\')
      and (me is null or not public.is_blocked_between(me, p.id))
    order by coalesce(f.accepted_at, f.created_at) desc, p.username
    limit least(greatest(coalesce(lim, 30), 1), 100) offset greatest(coalesce(off, 0), 0);
end $$;

-- Following ---------------------------------------------------------------------------
create or replace function public.follow_user(target uuid) returns text
  language plpgsql volatile security definer set search_path = public as
$$
declare me uuid := auth.uid(); pub boolean; st text;
begin
  if me is null then raise exception 'Sign in to follow people' using errcode = '42501'; end if;
  if target = me then raise exception 'You can''t follow yourself' using errcode = '22023'; end if;
  select pr.is_public into pub from public.profiles pr where pr.id = target and pr.onboarded;
  if not found then raise exception 'That account doesn''t exist' using errcode = 'P0002'; end if;
  if public.is_blocked_between(me, target) then raise exception 'You can''t follow this account' using errcode = '42501'; end if;
  insert into public.follows (follower_id, following_id, status, accepted_at)
    values (me, target, case when pub then 'accepted' else 'pending' end, case when pub then now() end)
    on conflict (follower_id, following_id) do nothing;
  select f.status into st from public.follows f where f.follower_id = me and f.following_id = target;
  return st;
end $$;

-- Unfollow, or cancel a pending request.
create or replace function public.unfollow_user(target uuid) returns void
  language plpgsql volatile security definer set search_path = public as
$$ begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  delete from public.follows where follower_id = auth.uid() and following_id = target;
end $$;

create or replace function public.respond_follow_request(requester uuid, accept boolean) returns void
  language plpgsql volatile security definer set search_path = public as
$$ begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if accept then
    update public.follows set status = 'accepted', accepted_at = now()
      where follower_id = requester and following_id = auth.uid() and status = 'pending';
  else
    delete from public.follows where follower_id = requester and following_id = auth.uid() and status = 'pending';
  end if;
  if not found then raise exception 'That request is no longer pending' using errcode = 'P0002'; end if;
end $$;

create or replace function public.remove_follower(follower uuid) returns void
  language plpgsql volatile security definer set search_path = public as
$$ begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  delete from public.follows where follower_id = follower and following_id = auth.uid();
end $$;

-- Pending follow requests to you, newest first.
create or replace function public.follow_requests(lim int default 50, off int default 0)
returns table (id uuid, username text, display_name text, avatar_url text, is_public boolean, relation text, follows_you boolean, requested_at timestamptz)
  language plpgsql stable security definer set search_path = public as
$$
#variable_conflict use_column
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  return query
    select p.id, p.username, p.display_name, p.avatar_url, p.is_public, public.relation_to(p.id), false, f.created_at
    from public.follows f join public.profiles p on p.id = f.follower_id
    where f.following_id = me and f.status = 'pending'
    order by f.created_at desc
    limit least(greatest(coalesce(lim, 50), 1), 100) offset greatest(coalesce(off, 0), 0);
end $$;

-- Blocking ------------------------------------------------------------------------------
-- Blocking removes follows both ways and any tags between the two of you.
create or replace function public.block_user(target uuid) returns void
  language plpgsql volatile security definer set search_path = public as
$$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if target = me then raise exception 'You can''t block yourself' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles where id = target) then raise exception 'That account doesn''t exist' using errcode = 'P0002'; end if;
  insert into public.blocks (blocker_id, blocked_id) values (me, target) on conflict do nothing;
  delete from public.follows where (follower_id = me and following_id = target) or (follower_id = target and following_id = me);
  delete from public.companion_tags where (tagger_id = me and tagged_id = target) or (tagger_id = target and tagged_id = me);
end $$;

create or replace function public.unblock_user(target uuid) returns void
  language plpgsql volatile security definer set search_path = public as
$$ begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  delete from public.blocks where blocker_id = auth.uid() and blocked_id = target;
end $$;

create or replace function public.blocked_users()
returns table (id uuid, username text, display_name text, avatar_url text, is_public boolean, relation text, follows_you boolean)
  language plpgsql stable security definer set search_path = public as
$$
#variable_conflict use_column
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  return query
    select p.id, p.username, p.display_name, p.avatar_url, p.is_public, 'none'::text, false
    from public.blocks b join public.profiles p on p.id = b.blocked_id
    where b.blocker_id = auth.uid()
    order by b.created_at desc;
end $$;

-- Companion tags ---------------------------------------------------------------------------
-- Tag people on one of your entries. Skips yourself, blocked accounts and people already tagged
-- (including ones who declined or removed themselves). At most 20 tags per entry.
create or replace function public.tag_companions(aid text, users uuid[]) returns int
  language plpgsql volatile security definer set search_path = public as
$$
declare me uuid := auth.uid(); u uuid; n int := 0; existing int;
begin
  if me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if not exists (select 1 from public.attendances a where a.id = aid and a.user_id = me) then
    raise exception 'You can only tag people on your own entries' using errcode = '42501';
  end if;
  select count(*) into existing from public.companion_tags t where t.attendance_id = aid;
  foreach u in array coalesce(users, '{}'::uuid[]) loop
    continue when u is null or u = me;
    continue when not exists (select 1 from public.profiles pr where pr.id = u and pr.onboarded);
    continue when public.is_blocked_between(me, u);
    exit when existing + n >= 20;
    insert into public.companion_tags (attendance_id, tagger_id, tagged_id) values (aid, me, u)
      on conflict (attendance_id, tagged_id) do nothing;
    if found then n := n + 1; end if;
  end loop;
  return n;
end $$;

-- The entry's owner takes a tag back (pending or accepted).
create or replace function public.untag_companion(aid text, tagged uuid) returns void
  language plpgsql volatile security definer set search_path = public as
$$ begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  delete from public.companion_tags where attendance_id = aid and tagged_id = tagged and tagger_id = auth.uid();
end $$;

create or replace function public.respond_companion_tag(tag uuid, accept boolean) returns void
  language plpgsql volatile security definer set search_path = public as
$$ begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  update public.companion_tags set status = case when accept then 'accepted' else 'declined' end, responded_at = now()
    where id = tag and tagged_id = auth.uid() and status = 'pending';
  if not found then raise exception 'That tag is no longer pending' using errcode = 'P0002'; end if;
end $$;

-- Remove yourself from an entry you were tagged on.
create or replace function public.leave_companion_tag(tag uuid) returns void
  language plpgsql volatile security definer set search_path = public as
$$ begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  update public.companion_tags set status = 'removed', responded_at = now()
    where id = tag and tagged_id = auth.uid() and status in ('pending', 'accepted');
  if not found then raise exception 'You aren''t tagged there' using errcode = 'P0002'; end if;
end $$;

-- Tags waiting for your answer, with just enough about the show to decide.
create or replace function public.companion_requests(lim int default 50, off int default 0)
returns table (tag_id uuid, attendance_id text, tagged_at timestamptz, tagger_id uuid, tagger_username text, tagger_display_name text,
               tagger_avatar_url text, show_name text, start_date date, end_date date, city text)
  language plpgsql stable security definer set search_path = public as
$$
#variable_conflict use_column
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  return query
    select t.id, t.attendance_id, t.created_at, p.id, p.username, p.display_name, p.avatar_url,
           e.name, e.start_date, e.end_date, coalesce(e.city, v.city)
    from public.companion_tags t
    join public.attendances a on a.id = t.attendance_id
    join public.events e on e.id = a.event_id
    left join public.venues v on v.id = e.venue_id
    join public.profiles p on p.id = t.tagger_id
    where t.tagged_id = me and t.status = 'pending' and not public.is_blocked_between(me, t.tagger_id)
    order by t.created_at desc
    limit least(greatest(coalesce(lim, 50), 1), 100) offset greatest(coalesce(off, 0), 0);
end $$;

-- People tagged on entries you can see. Everyone sees accepted tags; the entry's owner and the
-- tagged person also see pending ones.
create or replace function public.attendance_companions(aids text[])
returns table (tag_id uuid, attendance_id text, status text, user_id uuid, username text, display_name text, avatar_url text)
  language plpgsql stable security definer set search_path = public as
$$
#variable_conflict use_column
declare me uuid := auth.uid();
begin
  return query
    select t.id, t.attendance_id, t.status, p.id, p.username, p.display_name, p.avatar_url
    from public.companion_tags t join public.profiles p on p.id = t.tagged_id
    where t.attendance_id = any((coalesce(aids, '{}'::text[]))[1:200])
      and public.attendance_visible(t.attendance_id)
      and (
        (t.status = 'accepted' and (me is null or not public.is_blocked_between(me, t.tagged_id)))
        or (me is not null and t.status = 'pending' and (t.tagger_id = me or t.tagged_id = me))
      )
    order by t.created_at;
end $$;

-- Badge counts for your own profile: requests waiting for you.
create or replace function public.social_counts()
returns table (follow_requests int, companion_requests int)
  language sql stable security definer set search_path = public as
  $$ select
       (select count(*)::int from public.follows f where f.following_id = auth.uid() and f.status = 'pending'),
       (select count(*)::int from public.companion_tags t where t.tagged_id = auth.uid() and t.status = 'pending'
          and not public.is_blocked_between(auth.uid(), t.tagger_id)) $$;

-- Permissions ------------------------------------------------------------------------------
-- Internal helpers: not callable directly.
revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.relation_to(uuid) from public, anon, authenticated;
revoke execute on function public.follows_me(uuid) from public, anon, authenticated;
revoke execute on function public.accept_requests_when_public() from public, anon, authenticated;
-- Used by row level security policies, so every role needs them.
grant execute on function public.can_view_user(uuid) to anon, authenticated;
grant execute on function public.attendance_visible(text) to anon, authenticated;
grant execute on function public.like_contains(text) to anon, authenticated;
grant execute on function public.clean_handle(text) to anon, authenticated;
-- Visitors may read public profiles, their follower lists and confirmed companions.
grant execute on function public.profile_summary(text) to anon, authenticated;
grant execute on function public.list_follows(uuid, text, text, int, int) to anon, authenticated;
grant execute on function public.attendance_companions(text[]) to anon, authenticated;
-- Everything else needs an account (each also refuses calls without one).
do $$
declare f text;
begin
  foreach f in array array[
    'search_users(text, int, int)', 'follow_user(uuid)', 'unfollow_user(uuid)', 'respond_follow_request(uuid, boolean)',
    'remove_follower(uuid)', 'follow_requests(int, int)', 'block_user(uuid)', 'unblock_user(uuid)', 'blocked_users()',
    'tag_companions(text, uuid[])', 'untag_companion(text, uuid)', 'respond_companion_tag(uuid, boolean)',
    'leave_companion_tag(uuid)', 'companion_requests(int, int)', 'social_counts()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
