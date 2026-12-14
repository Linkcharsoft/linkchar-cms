-- Editors reach the database with their own JWT: what the panel checks, the database checks too.

drop policy "media_bucket_update_editors" on storage.objects;

create function private.user_request ()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.role()), '') in ('authenticated', 'anon')
$$;

-- The trash date is the database's: a date in the past would let the 30-day purge take a row at once.
create function private.clamp_deleted_at ()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.user_request() or new.deleted_at is null then
    return new;
  end if;
  new.deleted_at := case when tg_op = 'UPDATE' then coalesce(old.deleted_at, now()) else now() end;
  return new;
end
$$;

create trigger clamp_deleted_at
  before insert or update of deleted_at on public.documents
  for each row execute function private.clamp_deleted_at();

create trigger clamp_deleted_at
  before insert or update of deleted_at on public.media
  for each row execute function private.clamp_deleted_at();

-- Redirects come from publish_site (security definer) alone.
drop policy "redirects_insert_editors" on public.redirects;
drop policy "redirects_update_admins" on public.redirects;
revoke insert, update on public.redirects from authenticated;

create function private.media_path_ok (p_path text, p_folder text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p_folder ~ '^[a-z0-9-]+$'
    then p_path ~ ('^' || p_folder || '/[0-9]{4}/[0-9a-f-]{36}\.(jpg|png|webp|avif|gif|pdf|mp4|webm)$')
    else false
  end
$$;

-- Only the panel's own paths, {folder}/{year}/{uuid}.{ext}, never a profile photo or a retired file. Rows already stored keep theirs.
create function private.guard_media_path ()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.user_request() and (
    not coalesce(private.media_path_ok(new.path, new.folder), false)
    or exists (select 1 from public.media_retired where path = new.path)
  ) then
    raise exception 'media path % is not a library path', new.path using errcode = '23514';
  end if;
  return new;
end
$$;

create trigger guard_media_path
  before insert on public.media
  for each row execute function private.guard_media_path();

create or replace function public.replace_media (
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

  if split_part(existing.mime, '/', 1) <> split_part(p_mime, '/', 1) then
    raise exception 'media % takes a file of its own kind', p_id using errcode = 'CM005';
  end if;

  if not coalesce(private.media_path_ok(p_path, existing.folder), false) then
    raise exception 'media path % is not a library path', p_path using errcode = '23514';
  end if;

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

-- D-23: the build's own detail (log, job, app, branch, region, commit) is read through the service role, for admins only.
revoke select on public.publish_log from authenticated;
grant select (id, requested_by, requested_at, documents_count, removed_count, items, build_status, finished_at, error_code, retry_of, build_stamp, built_at, media)
  on public.publish_log to authenticated;

-- Checkpoints and publish versions are written by the database alone.
drop policy "document_versions_insert_editors" on public.document_versions;
create policy "document_versions_insert_editors" on public.document_versions
  for insert to authenticated
  with check (private.has_role('editor') and created_by = (select auth.uid()) and reason in ('conflict', 'restore', 'discard'));

create or replace function private.touch_document ()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Deleting a user empties their author columns (on delete set null): not an edit, and the author must stay empty.
  if (select auth.uid()) is null
    and to_jsonb(new) - 'created_by' - 'updated_by' = to_jsonb(old) - 'created_by' - 'updated_by'
    and (new.created_by is null or new.created_by is not distinct from old.created_by)
    and (new.updated_by is null or new.updated_by is not distinct from old.updated_by)
  then
    return new;
  end if;

  -- Only content changes bump the revision, so reordering a list never raises an edit conflict.
  new.revision := case
    when new.data is distinct from old.data
      or new.key is distinct from old.key
      or new.slug is distinct from old.slug
      or new.slugs is distinct from old.slugs
    then old.revision + 1
    else old.revision
  end;
  new.updated_at := now();
  new.updated_by := coalesce((select auth.uid()), old.updated_by);
  return new;
end
$$;

-- Without a session only the files the published site uses are listed: the same match as media_usage, kept per document.
create table private.published_media (
  document_id uuid not null references public.published_documents (id) on delete cascade,
  media_id uuid not null references public.media (id) on delete cascade,
  primary key (document_id, media_id)
);

create index published_media_media_idx on private.published_media (media_id);

create function private.media_ids_in (p_data jsonb)
returns setof uuid
language sql
stable
set search_path = ''
as $$
  select distinct m.id
  from jsonb_path_query(p_data, 'strict $.** ? (@.type() == "string")') as v (value)
  join public.media m on m.id = (v.value #>> '{}')::uuid
  where (v.value #>> '{}') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
$$;

create function private.sync_published_media ()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    delete from private.published_media where document_id = new.id;
  end if;
  insert into private.published_media (document_id, media_id)
  select new.id, id from private.media_ids_in(new.data) as id
  on conflict do nothing;
  return null;
end
$$;

create trigger sync_published_media
  after insert or update of data on public.published_documents
  for each row execute function private.sync_published_media();

insert into private.published_media (document_id, media_id)
select p.id, ids.id from public.published_documents p cross join lateral private.media_ids_in(p.data) as ids (id)
on conflict do nothing;

-- A video's poster is listed with the video.
create function private.is_published_media (p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.published_media where media_id = p_id)
    or exists (
      select 1 from public.media v
      join private.published_media r on r.media_id = v.id
      where v.poster_id = p_id and v.deleted_at is null
    )
$$;

revoke all on private.published_media from anon, authenticated;
-- The base revoke only covered the functions of its day; anon now has usage on the schema.
revoke execute on all functions in schema private from public;
alter default privileges in schema private revoke execute on functions from public;
grant usage on schema private to anon;
grant execute on function private.is_published_media (uuid) to anon, authenticated;

drop policy "media_select_not_deleted" on public.media;
create policy "media_select_published" on public.media
  for select to anon, authenticated
  using (deleted_at is null and private.is_published_media(id));

-- An admin could rename a superadmin or change their avatar: only role, can_publish and active were guarded.
create or replace function private.guard_profile_privileges ()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_role public.app_role;
begin
  -- No JWT subject: service role key, migrations or SQL editor.
  if (select auth.uid()) is null then
    return new;
  end if;

  actor_role := private.user_role();

  if old.role = 'superadmin' and new.id <> (select auth.uid()) and actor_role is distinct from 'superadmin' then
    raise exception 'Only superadmins can manage superadmins' using errcode = '42501';
  end if;

  if new.role is not distinct from old.role
    and new.can_publish is not distinct from old.can_publish
    and new.active is not distinct from old.active then
    return new;
  end if;

  if new.id = (select auth.uid()) then
    raise exception 'Cannot change your own role or permissions' using errcode = '42501';
  end if;

  if actor_role is null or actor_role < 'admin' then
    raise exception 'Only admins can change roles or permissions' using errcode = '42501';
  end if;

  if new.role = 'superadmin' and actor_role <> 'superadmin' then
    raise exception 'Only superadmins can manage superadmins' using errcode = '42501';
  end if;

  return new;
end
$$;

-- Two retries of the same failed publish both passed retryPublish's check and started two builds.
update public.publish_log p set retry_of = null
where retry_of is not null
  and exists (select 1 from public.publish_log q where q.retry_of = p.retry_of and q.id < p.id);
create unique index publish_log_one_retry on public.publish_log (retry_of) where retry_of is not null;
