---
'@linkcharsoft/cms': minor
---

The panel's texts were revised in both languages, one word per idea: the library is always called by its menu name, a new item is "Listo para publicar", content is "quitado del sitio", the trash offers "Recuperar" and "Eliminar para siempre", a page or file has a "URL" and a link points somewhere, sign-in speaks of "cuenta", and the technical role reads "Equipo técnico". Errors say what failed and what to do next ("No pudimos…", "Intentá de nuevo."); English uses contractions and "contact support"; texts that people without publish permission also read are impersonal ("the next time changes are published").

Some messages take a new parameter: `{media}` (the library's menu name) in `mediaInput.removeMessage`, `gallery.removeMessage`, `media.library.backToLibrary`, `media.uploader.checking` and `media.uploader.duplicate`, and `{min}` in `errors.account.weakPassword`. `fields.blocks.unknown`, `collectionList.emptyHelp` and `media.library.altMissingShort` no longer use one. No key was renamed or removed; a project override keeps working, and one that wants the library's name can add `{media}`.

The users list shows "Sí" or "No" under "Verificación", like the "Publica" column, and its header reads "Verificación en dos pasos" on hover.

To update a project: nothing, unless it overrides one of the messages above with its own text.
