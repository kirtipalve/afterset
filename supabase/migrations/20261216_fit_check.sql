-- Afterset Fit Check (Dec 2026): outfit photos on a show, kept apart from the show's photos.
-- Run in the Supabase SQL Editor after the earlier migrations. Safe to run again.
-- Existing photos keep kind = null, which means a photo of the show. Who can see a photo
-- is unchanged: the photos read policy already follows the entry it belongs to.
alter table public.photos add column if not exists kind text;
do $$ begin
  alter table public.photos add constraint photos_kind_check check (kind is null or kind = 'fit');
exception when duplicate_object then null;
end $$;
create index if not exists photos_attendance_kind_idx on public.photos (attendance_id, kind);
