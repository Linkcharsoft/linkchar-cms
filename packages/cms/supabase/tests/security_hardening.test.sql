begin;
create extension if not exists pgtap with schema extensions;

select plan(37);

insert into auth.users (id, email, raw_user_meta_data) values
  ('64000000-0000-0000-0000-00000000000e', 'editor-hardening@test.local', '{"name": "Editor"}'),
  ('64000000-0000-0000-0000-00000000000b', 'publisher-hardening@test.local', '{"name": "Publisher"}'),
  ('64000000-0000-0000-0000-00000000000a', 'admin-hardening@test.local', '{"name": "Admin"}'),
  ('64000000-0000-0000-0000-00000000000f', 'super-hardening@test.local', '{"name": "Super"}');
update public.profiles set can_publish = true where id = '64000000-0000-0000-0000-00000000000b';
update public.profiles set role = 'admin' where id = '64000000-0000-0000-0000-00000000000a';
update public.profiles set role = 'superadmin' where id = '64000000-0000-0000-0000-00000000000f';

insert into public.media (id, path, filename, mime, size, folder, poster_id) values
  ('64000000-0000-0000-0000-0000000000a1', 'general/2026/64000000-0000-0000-0000-000000000a01.png', 'publicada.png', 'image/png', 10, 'general', null),
  ('64000000-0000-0000-0000-0000000000a2', 'general/2026/64000000-0000-0000-0000-000000000a02.png', 'borrador.png', 'image/png', 10, 'general', null),
  ('64000000-0000-0000-0000-0000000000a3', 'general/2026/64000000-0000-0000-0000-000000000a03.png', 'suelta.png', 'image/png', 10, 'general', null),
  ('64000000-0000-0000-0000-0000000000a4', 'general/2026/64000000-0000-0000-0000-000000000a04.webp', 'portada.webp', 'image/webp', 10, 'general', null),
  ('64000000-0000-0000-0000-0000000000a5', 'general/2026/64000000-0000-0000-0000-000000000a05.mp4', 'video.mp4', 'video/mp4', 10, 'general', '64000000-0000-0000-0000-0000000000a4'),
  ('64000000-0000-0000-0000-0000000000a6', 'general/2026/64000000-0000-0000-0000-000000000a06.png', 'papelera.png', 'image/png', 10, 'general', null),
  ('64000000-0000-0000-0000-0000000000a7', 'general/2026/64000000-0000-0000-0000-000000000a07.png', 'sin-uso.png', 'image/png', 10, 'general', null);
update public.media set deleted_at = now() - interval '1 day' where id = '64000000-0000-0000-0000-0000000000a6';
insert into public.media_retired (path, media_id) values ('general/2026/64000000-0000-0000-0000-000000000r01.png', '64000000-0000-0000-0000-0000000000a1');

insert into public.documents (id, type, data, slugs) values
  ('64000000-0000-0000-0000-0000000000d1', 'post', '{"cover": "64000000-0000-0000-0000-0000000000a2"}', '{"es": "nota"}'),
  ('64000000-0000-0000-0000-0000000000d2', 'post', '{}', '{}');
insert into public.published_documents (id, type, data) values
  ('64000000-0000-0000-0000-0000000000d1', 'post', '{"cover": "64000000-0000-0000-0000-0000000000a1", "body": {"content": [{"attrs": {"mediaId": "64000000-0000-0000-0000-0000000000a5"}}]}, "gallery": ["64000000-0000-0000-0000-0000000000a6"]}');
insert into storage.objects (bucket_id, name) values ('media', 'general/2026/64000000-0000-0000-0000-000000000a01.png');
insert into public.publish_log (requested_by, error_code, error_detail, job_id) values ('64000000-0000-0000-0000-00000000000b', 'build_failed', 'npm ERR!', 'mock-1');
insert into public.publish_log (requested_by, retry_of) select requested_by, id from public.publish_log where job_id = 'mock-1';
select throws_ok(
  $$ insert into public.publish_log (requested_by, retry_of) select requested_by, id from public.publish_log where job_id = 'mock-1' $$,
  '23505', null,
  'a failed publish is retried once: a second retry of it is refused'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "64000000-0000-0000-0000-00000000000e", "role": "authenticated"}', true);

update storage.objects set name = 'general/2026/movido.png' where bucket_id = 'media' and name = 'general/2026/64000000-0000-0000-0000-000000000a01.png';

update public.documents set deleted_at = '2000-01-01' where id = '64000000-0000-0000-0000-0000000000d2';
select is((select deleted_at from public.documents where id = '64000000-0000-0000-0000-0000000000d2'), now(), 'trashing a document takes the database''s date, not the one sent');
update public.documents set deleted_at = '2000-01-01' where id = '64000000-0000-0000-0000-0000000000d2';
select is((select deleted_at from public.documents where id = '64000000-0000-0000-0000-0000000000d2'), now(), 'a trashed document keeps its trash date');
update public.documents set deleted_at = null where id = '64000000-0000-0000-0000-0000000000d2';
select is((select deleted_at from public.documents where id = '64000000-0000-0000-0000-0000000000d2'), null, 'restoring from the trash still works');
update public.media set deleted_at = '2000-01-01' where id = '64000000-0000-0000-0000-0000000000a3';
select is((select deleted_at from public.media where id = '64000000-0000-0000-0000-0000000000a3'), now(), 'trashing a file takes the database''s date');

select throws_ok(
  $$ insert into public.redirects (from_path, to_path, status) values ('/', 'https://example.org', 302) $$,
  '42501', null,
  'an editor can''t create a redirect'
);

select throws_ok(
  $$ insert into public.media (path, mime, size, folder) values ('avatars/64000000-0000-0000-0000-00000000000a/64000000-0000-0000-0000-000000000b01.webp', 'image/webp', 1, 'general') $$,
  '23514', null,
  'an editor can''t register a profile photo as a library file'
);
select throws_ok(
  $$ insert into public.media (path, mime, size, folder) values ('general/2026/64000000-0000-0000-0000-000000000b02.html', 'image/png', 1, 'general') $$,
  '23514', null,
  'a library file keeps an extension of its own kinds'
);
select throws_ok(
  $$ insert into public.media (path, mime, size, folder) values ('otra/2026/64000000-0000-0000-0000-000000000b03.png', 'image/png', 1, 'general') $$,
  '23514', null,
  'a library file lives in its own folder'
);
select throws_ok(
  $$ insert into public.media (path, mime, size, folder) values ('general/2026/64000000-0000-0000-0000-000000000r01.png', 'image/png', 1, 'general') $$,
  '23514', null,
  'a retired path can''t be registered again'
);
select lives_ok(
  $$ insert into public.media (path, mime, size, folder) values ('general/2026/64000000-0000-0000-0000-000000000b04.png', 'image/png', 1, 'general') $$,
  'an editor registers an upload of the panel'
);
select throws_ok(
  $$ select public.replace_media('64000000-0000-0000-0000-0000000000a1', 'avatars/64000000-0000-0000-0000-00000000000a/64000000-0000-0000-0000-000000000b05.webp', 'x.webp', 'image/webp', 1) $$,
  '23514', null,
  'a replacement can''t point to a profile photo'
);
select throws_ok(
  $$ select public.replace_media('64000000-0000-0000-0000-0000000000a1', 'general/2026/64000000-0000-0000-0000-000000000b06.html', 'x.png', 'image/png', 1) $$,
  '23514', null,
  'a replacement can''t point to a file of another kind'
);
select lives_ok(
  $$ select public.replace_media('64000000-0000-0000-0000-0000000000a2', 'general/2026/64000000-0000-0000-0000-000000000b07.webp', 'x.webp', 'image/webp', 1) $$,
  'an editor replaces a file with a panel upload'
);

select throws_ok(
  $$ select error_detail from public.publish_log $$,
  '42501', null,
  'an editor can''t read the build log'
);
select throws_ok(
  $$ select job_id, app_id, branch, region, commit from public.publish_log $$,
  '42501', null,
  'an editor can''t read the build job'
);
select lives_ok(
  $$ select id, build_status, error_code, build_stamp, items, media from public.publish_log $$,
  'an editor reads the publish history'
);

select throws_ok(
  $$ insert into public.document_versions (document_id, data, reason) values ('64000000-0000-0000-0000-0000000000d1', '{}', 'publish') $$,
  '42501', null,
  'an editor can''t write a publish version'
);
select throws_ok(
  $$ insert into public.document_versions (document_id, data, reason) values ('64000000-0000-0000-0000-0000000000d1', '{}', 'checkpoint') $$,
  '42501', null,
  'an editor can''t write a checkpoint'
);
select lives_ok(
  $$ insert into public.document_versions (document_id, data, reason) values ('64000000-0000-0000-0000-0000000000d1', '{}', 'conflict') $$,
  'an editor keeps their version of a conflict'
);

update public.documents set slugs = '{"es": "otra-nota"}' where id = '64000000-0000-0000-0000-0000000000d1';
select is((select revision from public.documents where id = '64000000-0000-0000-0000-0000000000d1'), 2, 'a new URL alone is a new revision');

select set_config('request.jwt.claims', '{"sub": "64000000-0000-0000-0000-00000000000b", "role": "authenticated"}', true);
select throws_ok(
  $$ insert into public.redirects (from_path, to_path, status) values ('/', 'https://example.org', 302) $$,
  '42501', null,
  'a publisher can''t create a redirect either'
);

select set_config('request.jwt.claims', '{"sub": "64000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
select throws_ok(
  $$ update public.redirects set to_path = 'https://example.org' $$,
  '42501', null,
  'an admin can''t rewrite a redirect by hand'
);

select throws_ok(
  $$ update public.profiles set name = 'Otro nombre' where id = '64000000-0000-0000-0000-00000000000f' $$,
  '42501', 'Only superadmins can manage superadmins',
  'an admin can''t rename a superadmin'
);
select throws_ok(
  $$ update public.profiles set seen_tours = '{panel}' where id = '64000000-0000-0000-0000-00000000000f' $$,
  '42501', 'Only superadmins can manage superadmins',
  'an admin can''t touch any other column of a superadmin'
);
update public.profiles set name = 'Editor renombrado' where id = '64000000-0000-0000-0000-00000000000e';
select is((select name from public.profiles where id = '64000000-0000-0000-0000-00000000000e'), 'Editor renombrado', 'an admin still renames an editor');

select set_config('request.jwt.claims', '{"sub": "64000000-0000-0000-0000-00000000000f", "role": "authenticated"}', true);
update public.profiles set name = 'Super renombrado' where id = '64000000-0000-0000-0000-00000000000f';
select is((select name from public.profiles where id = '64000000-0000-0000-0000-00000000000f'), 'Super renombrado', 'a superadmin still renames themselves');

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);

select results_eq(
  $$ select id from public.media where id::text like '64000000-%' order by id $$,
  $$ values ('64000000-0000-0000-0000-0000000000a1'::uuid), ('64000000-0000-0000-0000-0000000000a4'::uuid), ('64000000-0000-0000-0000-0000000000a5'::uuid) $$,
  'without a session only the files the published site uses are listed, a video''s poster included'
);
select is_empty(
  $$ select 1 from public.media where id = '64000000-0000-0000-0000-0000000000a2' $$,
  'a file used only by a draft is not listed'
);
select is_empty(
  $$ select 1 from public.media where id = '64000000-0000-0000-0000-0000000000a6' $$,
  'a trashed file is not listed, even if a published document still holds it'
);
select is_empty(
  $$ select 1 from public.media where id = '64000000-0000-0000-0000-0000000000a7' $$,
  'an unused file is not listed'
);

reset role;
update public.published_documents set data = '{"cover": "64000000-0000-0000-0000-0000000000a2"}' where id = '64000000-0000-0000-0000-0000000000d1';
set local role anon;
select results_eq(
  $$ select id from public.media where id::text like '64000000-%' order by id $$,
  $$ values ('64000000-0000-0000-0000-0000000000a2'::uuid) $$,
  'publishing again lists what the new version uses and stops listing the rest'
);

reset role;
delete from public.published_documents where id = '64000000-0000-0000-0000-0000000000d1';
set local role anon;
select is_empty(
  $$ select 1 from public.media where id::text like '64000000-%' $$,
  'unpublishing a document stops listing its files'
);

reset role;
select is(
  (select count(*) from storage.objects where bucket_id = 'media' and name = 'general/2026/64000000-0000-0000-0000-000000000a01.png'),
  1::bigint,
  'an editor can''t move or overwrite a file in the media bucket'
);
select is(
  (select count(*) from public.media where id::text like '64000000-%'),
  7::bigint,
  'the service role still sees the whole library'
);

select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and has_function_privilege('anon', p.oid, 'execute')),
  array['is_published_media'],
  'anon executes no private function but the published media check'
);
select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and has_function_privilege('authenticated', p.oid, 'execute')),
  array['can_publish', 'has_role', 'is_published_media', 'user_role'],
  'signed-in users execute only the private checks their policies call'
);

select * from finish();
rollback;
