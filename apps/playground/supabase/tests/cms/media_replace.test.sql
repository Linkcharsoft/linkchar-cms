begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email, raw_user_meta_data) values
  ('63000000-0000-0000-0000-00000000000c', 'editor-replace@test.local', '{"name": "Editor"}');

insert into public.media (id, path, filename, mime, size, width, height, alt, caption, folder, focal_x, focal_y) values
  ('63000000-0000-0000-0000-0000000000e1', 'general/2026/63000000-0000-0000-0000-000000000a01.png', 'obra-06.png', 'image/png', 420, 1600, 1067, '{"es": "Obra"}', '{"es": "Patio"}', 'general', 0.2, 0.8),
  ('63000000-0000-0000-0000-0000000000e2', 'general/2026/63000000-0000-0000-0000-000000000a02.pdf', 'plano.pdf', 'application/pdf', 900, null, null, '{}', '{}', 'general', null, null);

insert into public.media (id, path, filename, mime, size, alt, deleted_at) values
  ('63000000-0000-0000-0000-0000000000e3', 'general/2026/63000000-0000-0000-0000-000000000a03.png', 'vieja.png', 'image/png', 100, '{"es": "Vieja"}', now());

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "63000000-0000-0000-0000-00000000000c", "role": "authenticated"}', true);

select throws_ok(
  $$ update public.media set path = 'general/2026/otra.png' where id = '63000000-0000-0000-0000-0000000000e1' $$,
  '42501', null,
  'an editor can''t point an item to another path by hand'
);
select throws_ok(
  $$ select * from public.media_retired $$,
  '42501', null,
  'the paths a replacement left behind are not readable by editors'
);

select lives_ok(
  $$ select public.replace_media('63000000-0000-0000-0000-0000000000e1', 'general/2026/63000000-0000-0000-0000-000000000b01.webp', 'obra-06-v2.jpg', 'image/webp', 380, 1600, 1200, 'data:image/webp;base64,AA', null, null) $$,
  'an editor replaces the file of an image'
);

reset role;

select results_eq(
  $$ select path, filename, mime, size, width, height, alt, caption, folder, focal_x, focal_y, replaced_by from public.media where id = '63000000-0000-0000-0000-0000000000e1' $$,
  $$ values ('general/2026/63000000-0000-0000-0000-000000000b01.webp', 'obra-06-v2.jpg', 'image/webp', 380::bigint, 1600, 1200, '{"es": "Obra"}'::jsonb, '{"es": "Patio"}'::jsonb, 'general', 0.2::real, 0.8::real, '63000000-0000-0000-0000-00000000000c'::uuid) $$,
  'the item takes the new file and keeps its texts, folder and focal point'
);
select isnt(
  (select replaced_at from public.media where id = '63000000-0000-0000-0000-0000000000e1'), null,
  'the replacement is dated'
);
select results_eq(
  $$ select path, media_id from public.media_retired where media_id = '63000000-0000-0000-0000-0000000000e1' $$,
  $$ values ('general/2026/63000000-0000-0000-0000-000000000a01.png', '63000000-0000-0000-0000-0000000000e1'::uuid) $$,
  'the old path is kept to be removed later'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "63000000-0000-0000-0000-00000000000c", "role": "authenticated"}', true);

select throws_ok(
  $$ select public.replace_media('63000000-0000-0000-0000-0000000000e2', 'general/2026/63000000-0000-0000-0000-000000000b02.webp', 'foto.webp', 'image/webp', 100, 10, 10, null, null, null) $$,
  'CM005', null,
  'a PDF is not replaced by an image'
);
select throws_ok(
  $$ select public.replace_media('63000000-0000-0000-0000-0000000000e3', 'general/2026/63000000-0000-0000-0000-000000000b03.webp', 'foto.webp', 'image/webp', 100, 10, 10, null, null, null) $$,
  'CM004', null,
  'an item in the trash is not replaced'
);
select throws_ok(
  $$ select public.replace_media('63000000-0000-0000-0000-0000000000e1', 'general/2026/63000000-0000-0000-0000-000000000a02.pdf', 'plano.webp', 'image/webp', 100, 10, 10, null, null, null) $$,
  '23505', null,
  'a path another item holds is refused'
);
select throws_ok(
  $$ select public.replace_media('63000000-0000-0000-0000-0000000000e1', 'general/2026/63000000-0000-0000-0000-000000000a01.png', 'vuelta.png', 'image/png', 100, 10, 10) $$,
  '23505', null,
  'the old file waiting for removal can''t come back as the new one'
);
select throws_ok(
  $$ select public.replace_media('63000000-0000-0000-0000-0000000000e1', 'general/2026/63000000-0000-0000-0000-000000000b01.webp', 'mismo.webp', 'image/webp', 100, 10, 10) $$,
  '23505', null,
  'its own path is refused: it would be retired and purged while the item uses it'
);
select throws_ok(
  $$ select public.replace_media('63000000-0000-0000-0000-0000000000e1', 'general/2026/63000000-0000-0000-0000-000000000b04.webp', 'grande.webp', 'image/webp', 100, 10, 10, null, null, 'nothex') $$,
  '23514', null,
  'the table checks still apply'
);

reset role;
set local role anon;
select throws_ok(
  $$ select public.replace_media('63000000-0000-0000-0000-0000000000e1', 'general/2026/63000000-0000-0000-0000-000000000b05.webp', 'x.webp', 'image/webp', 100, 10, 10, null, null, null) $$,
  '42501', null,
  'visitors can''t call it'
);

reset role;
select has_column('public', 'publish_log', 'media', 'each publish keeps the replaced files it took');

select * from finish();
rollback;
