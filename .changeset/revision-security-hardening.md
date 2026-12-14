---
'@linkcharsoft/cms': minor
---

Security hardening of the database, Storage and the server, from a full review of 0.20.0. The new migration `20261215000000_security_hardening.sql` closes what a signed-in editor could do by calling Supabase directly, without the panel:

- Storage: the media bucket no longer lets an editor move or overwrite any object (published images, someone else's avatar).
- Trash: `deleted_at` takes the database's time on user requests, so a date in the past can no longer make the purge delete content or files for good before its 30 days.
- Redirects: editors and admins can no longer insert or update `redirects`; the 301s of a changed URL are still written by `publish_site`.
- Media paths: a new file needs a `folder/YYYY/uuid.ext` path that was never retired, in `media` and in `replace_media`; `media:pull` skips paths with `..` or an extension that isn't a media file.
- Publish log: build details (`error_detail`, job, app, region, commit, stamp) are read with the service role and shown to admins only.
- Versions: an editor can only add versions of the kinds the panel writes (conflict, restore, discard).
- A change of URL alone (`slugs`) now raises the revision, so publishing sees it.
- Visitors (anon) only read the media that published content uses, plus their posters. A file's direct URL keeps working for whoever has it.
- An admin can't change any field of a superadmin's profile (name, avatar, tours), not only the role and permissions.
- Two retries of the same failed publish at once start a single build.
- Deleting a user from Supabase (the dashboard or the admin API) no longer fails when they edited content: their documents, versions, files, activity and publishes stay, without an author, and nothing reads as edited.
- The preview route no longer redirects to another site from a crafted `?path=`.

Site readers fail instead of building an empty site: a read error from Supabase during `next build` (Supabase down, a timeout) now stops the build with the reader and the cause (`listDocuments("posts") could not read the documents from Supabase: …`) instead of publishing defaults, 404s or empty lists. The previous deploy keeps serving. A document that doesn't exist is still a 404 or `null`.

The readers and `media:pull` read past Supabase's 1000-row cap (`max_rows`): `listDocuments`, `staticParams` and the sitemap stopped at the first 1000 rows, and `media:pull` deleted the files of the media left out.

A file field (`image`, `gallery`, `file`, `videoFile`) with `localized: false` now fails at startup with a clear error: other languages already reuse its file until an editor gives them their own, and the panel stored it per language anyway.

To update a project: run `linkchar-cms migrations sync` and `supabase db push`. Things that stop working on purpose:
- inserting or updating `redirects` with a user session (a script or a seed must use the service role);
- reading media that no published content uses without a session (the site reads Media through the readers, which already go through what is published).

Also turn on "Secure password change" in the hosted project (Authentication › Sign In / Providers › Email), so changing a password through Supabase Auth directly needs a recent sign-in, as the account screen already does.
