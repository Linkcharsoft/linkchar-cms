---
'@linkcharsoft/cms': minor
---

The panel's texts were revised in both languages, one word per idea: the library is always called by its menu name, a new item is "Listo para publicar", content is "quitado del sitio", the trash offers "Recuperar" and "Eliminar para siempre", a page or file has a "URL" and a link points somewhere, sign-in speaks of "cuenta", and the technical role reads "Equipo técnico". Errors say what failed and what to do next ("No pudimos…", "Intentá de nuevo."); English uses contractions and "contact support"; texts that people without publish permission also read are impersonal ("the next time changes are published").

Some messages take a new parameter: `{media}` (the library's menu name) in `mediaInput.removeMessage`, `gallery.removeMessage`, `media.library.backToLibrary`, `media.uploader.checking` and `media.uploader.duplicate`, and `{min}` in `errors.account.weakPassword`. `fields.blocks.unknown`, `collectionList.emptyHelp` and `media.library.altMissingShort` no longer use one. No key was renamed or removed; a project override keeps working, and one that wants the library's name can add `{media}`.

Inside a sentence or between parentheses, a language keeps its own casing ("Falta en inglés", "Título (inglés)", "in English"); only standalone labels are capitalized: the language selector and the original text's label. A block whose type left the schema shows "Bloque que ya no se usa", with the explanation underneath, and its delete button asks "¿Borrar el bloque que ya no se usa?" (new keys `fields.blocks.unknownTitle` and `fields.blocks.removeUnknownMessage`). The invitation email also speaks of "cuenta": "Crear mi cuenta".

The users list shows "Sí" or "No" under "Verificación", like the "Publica" column, and its header reads "Verificación en dos pasos" on hover.

To update a project: nothing in the code, unless it overrides one of the messages above with its own text. The invitation email is a file of the project and keeps its text: if the project never edited it, delete `supabase/templates/invite.html`, run `linkchar-cms templates`, and push it to the hosted project (`supabase config push`, or Authentication → Emails).
