---
'@linkcharsoft/cms': minor
---

The panel adapts to who is signed in. Whoever can't publish reads "Pendientes" in the header and "Cambios pendientes" in Publish: the pending list without ticks or button, each ready change marked "Listo para publicar", and a line on who publishes. The editor offers "Ver qué falta" (to the first missing field) instead of "Revisar y publicar", and a failed publish, a stale draft and the welcome tour say who can take them on. Build details (the raw error and the console link, now folded under "Para soporte"), simulated publishes, the unverified-circuit warning and the video's egress note are shown to admins and superadmins only, by role and not by the publish permission. The publish toast reads "Publicación en marcha", and a failed publish a retry replaced is greyed with "Se resolvió con el reintento de las …".

A published document whose changes are missing content reads "Publicado · falta completar" (`changedIncomplete`, in `DocumentDisplayStatusType` and the tables' status filter) instead of "Incompleto", which is now only for documents the site doesn't have yet; "Cambios sin publicar" turns blue like "Listo para publicar". Every status chip carries its meaning for the site (`documentStatusHelp.*`) on hover and for screen readers, and the status filter lists each status with that line.

Activity leaves "Ingresó al panel" out unless "Incluir ingresos al panel" is ticked (`?ingresos=1`; the "Cuenta y accesos" group includes them unless `?ingresos=0`), and an empty list that sign-ins would fill offers to include them. `listActivity` takes `logins` and returns `loginsHidden`.

New catalog keys: `documentStatus.changedIncomplete`, `documentStatusHelp.*`, `publishStatusHelp.failedNoPublish`, `shell.pending`, `publishPanel.titleNoPublish`, `publishPanel.forSupport`, `publishPanel.readyTag`, `publishPanel.resolvedByRetry`, `publishPanel.retriedAt`, `editor.seeMissing`, `overview.staleDraftNoPublish`, `tours.welcome.publish.descriptionNoPublish` and `activityScreen.includeLogins`. `publishPanel.done` and `activityScreen.subtitle` changed text.
