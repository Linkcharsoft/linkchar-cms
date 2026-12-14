---
'@linkcharsoft/cms': patch
---

Nothing an editor types is lost on the way out of the editor. A draft with an invalid field saves the valid changes and keeps that field's stored value, per language and per list or block item; leaving the editor (Volver, the sidebar) says which fields weren't saved, and "Revisar y publicar", "Duplicar" and the trash save what is pending first: Review and Duplicate stay on the editor and open the field that didn't save, the trash goes ahead with the same notice. An import (`upsert`) refuses a found document with an invalid field instead of saving its valid part.

An item someone else sends to the trash while it is edited stops saving and says so ("En la papelera: ya no se guarda") with a toast that stays until closed: copy what you typed, or recover it from the trash. A page or singleton saved for the first time shows its history and "Revisar y publicar" without a reload, and going back to a version or to what is published checks again what is missing. A file recovered from the trash inside a field no longer reads as "Está en la papelera".

Pressing Enter twice in "Crear …" from a relation creates one document. The "missing" notice's link to an alt text focuses the field's "Completar el texto alternativo" button. Gallery and blocks limits read right with a limit of one ("Quitá imágenes: el máximo es 1"). The editor's document actions and the collection table no longer copy props into state while rendering.

New catalog keys: `editor.autosave.trashed`, `editor.trashedWhileEditing.*`, `editor.unsavedOnLeave.*`; `validation.maxImages`, `validation.minImages` and `validation.maxBlocks` changed their text.
