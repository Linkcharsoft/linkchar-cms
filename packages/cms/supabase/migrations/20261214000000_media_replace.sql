-- A replaced file takes a new path (sites cache /cms-media/<path> as immutable); id, texts and uses stay.
alter table public.media
  add column replaced_at timestamptz,
  add column replaced_by uuid references public.profiles (id) on delete set null;

create index media_replaced_idx on public.media (replaced_at) where replaced_at is not null and deleted_at is null;

-- Paths a replacement left behind; only the secret key reads them, to remove the objects once the site moved on.
create table public.media_retired (
  path text primary key,
  media_id uuid not null references public.media (id) on delete cascade,
  retired_at timestamptz not null default now()
);

create index media_retired_at_idx on public.media_retired (retired_at);

alter table public.media_retired enable row level security;

revoke all on public.media_retired from anon, authenticated;
grant select, insert, update, delete on public.media_retired to service_role;

-- The replaced files each publish took to the site: [{ "id": "…", "name": "obra-06-v2.jpg" }].
alter table public.publish_log
  add column media jsonb not null default '[]'::jsonb check (jsonb_typeof(media) = 'array');

create function public.replace_media (
  p_id uuid,
  p_path text,
  p_filename text,
  p_mime text,
  p_size bigint,
  p_width integer default null,
  p_height integer default null,
  p_blur_data_url text default null,
  p_duration real default null,
  p_hash text default null
)
returns public.media
language plpgsql
security definer
set search_path = ''
as $$
declare
  existing public.media;
  replaced public.media;
begin
  if not private.has_role('editor') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  select * into existing from public.media where id = p_id for update;
  if not found or existing.deleted_at is not null then
    raise exception 'media % is not in the library', p_id using errcode = 'CM004';
  end if;

  -- An image stays an image, a PDF a PDF and a video a video: fields and the site expect the kind they picked.
  if split_part(existing.mime, '/', 1) <> split_part(p_mime, '/', 1) then
    raise exception 'media % takes a file of its own kind', p_id using errcode = 'CM005';
  end if;

  -- Its own path or an old file waiting for removal can't be the new one: it would go with the purge.
  if p_path = existing.path then
    raise exception 'media % already has path %', p_id, p_path using errcode = '23505';
  end if;
  if exists (select 1 from public.media_retired where path = p_path) then
    raise exception 'path % was retired', p_path using errcode = '23505';
  end if;

  insert into public.media_retired (path, media_id) values (existing.path, existing.id);

  update public.media set
    path = p_path,
    filename = p_filename,
    mime = p_mime,
    size = p_size,
    width = p_width,
    height = p_height,
    blur_data_url = p_blur_data_url,
    duration = p_duration,
    hash = p_hash,
    replaced_at = now(),
    replaced_by = (select auth.uid())
  where id = p_id
  returning * into replaced;

  return replaced;
end
$$;

revoke execute on function public.replace_media (uuid, text, text, text, bigint, integer, integer, text, real, text) from public, anon;
grant execute on function public.replace_media (uuid, text, text, text, bigint, integer, integer, text, real, text) to authenticated;
