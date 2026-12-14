---
'@linkcharsoft/cms': minor
---

The invitation and recovery emails name the site in the subject ("Te invitaron al panel de contenido de {product}", "Elegí una contraseña nueva para el panel de {product}"), carry the link as text for when the button doesn't work, and say what to do when it expired: ask whoever invited you to resend it, or ask for a new one from "Olvidé mi contraseña". An expired or used link lands on a screen that says the same.

`linkchar-cms templates` now updates the branded emails 0.11 to 0.20 wrote when the project never edited them, and the subject in `config.toml` when it is still the one an earlier version wrote; a project's own HTML and subject stay. `doctor` compares them with the project's product name.

New catalog keys: `emails.*.subjectFor`, `emails.*.copyLink`, `emails.*.expires`.

To update a project: run `linkchar-cms templates`, then push the templates and the `[auth.email.template.*]` subjects to the hosted project (`supabase config push`, or paste them in Authentication › Emails).
