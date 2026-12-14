---
'@linkcharsoft/cms': minor
---

A session that ends while someone edits no longer loses what they typed. The save comes back as "Sesión vencida: sin guardar" instead of sending the editor to sign in, nothing retries, and a dialog asks for the password of the same account ("Entrás como …"), and for the code when the account has two-step verification; the browser keeps the session only once both are right, so the page never leaves for the sign-in screen meanwhile. Once back in, everything pending saves at once, "Guardamos tus cambios" confirms it and the focus goes back to the last field. Closing the dialog keeps the text on screen with "Volver a entrar" next to the status; leaving through a panel link or "Revisar y publicar" asks first ("¿Salir sin guardar?"), and reloading or closing the tab gets the browser's warning. A browser where another tab signed in with another account never saves with that account: the dialog says which one is open and asks for the editor's own. If another tab signs in again with the same account, the dialog closes by itself and saves.

The panel's proxy lets a server action through without a session, so the action answers for itself; before, the browser repeated its POST on the sign-in page and the retries ended in 405s.

`saveDocument` returns `{ status: 'session', other }` instead of redirecting, and takes the `userId` of the account that opened the editor. New actions `reauthenticate` and `getSessionUser`; new catalog keys `editor.autosave.signedOut`, `editor.autosave.signIn` and `editor.session.*`; `ConfirmAction` takes `rejectLabel` and `rejectVariant`, and `MfaChallengeForm` takes `formId` (its submit button lives in a dialog's footer) and `verify` (checks the code elsewhere and stays on the screen).

To update a project: run `linkchar-cms routes` (`doctor` fails until the two new actions are re-exported).
