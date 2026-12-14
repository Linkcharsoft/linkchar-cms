---
'@linkcharsoft/cms': patch
---

Panel fixes from a full review on phones, tablets and in English:

- Below 1280 px the editor folds Duplicar and the trash into its "⋯" menu and keeps its bar on one row; from 640 to 1279 px the visibility switch goes after that menu.
- On a phone a failed publish shows as a red dot on Publicar/Pendientes, with the status chip's text for screen readers; each activity event is a compact card (the action, then "14/12, 11:03 · QA Editor"); the pager drops « and » to fit one line; an upload card puts its fields under the preview and the name.
- Opening the preview brings the page section back below the sticky section select and scrolls only the preview, never the editor around it; closing the history gives the focus back to what opened it.
- An empty collection shows only its empty state; a search or a filter counts its results out of the whole collection ("0 de 49 contenidos").
- Publish reads what a change still lacks in amber, as the editor does; inside Publish a failed publish asks to retry it there; a failed publish reads as fixed once a later publish of the same branch builds the site. English says "Publishing history".
- A file in use asks to choose another file or remove it; a user card's status chip no longer opens its line with a dot; the collection guide tells an editor who can't publish that an administrator does; the Media guide points at the trash button and the first missing alt text.
- An action that can't reach the server (no connection, a server error) fails like one the server refused: nothing keeps loading (Publicar, Reintentar, the trash, saving a file's details, a sign-in), what changed at once goes back (the visibility switch, a collection's order) and the usual error shows, or "No pudimos conectarnos. Revisá tu conexión y volvé a intentar." A redirect from the server still goes through.
- The publish counter keeps the newest answer when an older poll arrives late. Signing out ends the session of this browser only, as "Cerrar sesión" says; the account screen still closes the others.

New catalog keys: `collectionList.countOf`, `publishStatusHelp.failedHere`, `errors.network`.
