---
'@linkcharsoft/cms': patch
---

The users list shows who has two-step verification again, and offers "Restablecer verificación" for them. GoTrue's user list leaves each account's factors out, so every user read "—" and an admin could not reset the device of someone who lost their phone; the list now reads each account's factors from the MFA Admin API.

Panel fixes from a visual review at 1440, 768 and 375 px in both panel languages:

- On a phone, a word longer than the screen (a title, a URL, an alt text) no longer widens the whole page. That happened in the overview alerts, the publish screen, notices and stacked tables, so the page loaded zoomed out or scrolled sideways. Notices keep their text beside the icon at any width.
- The users table switches to one card per user below 1280 px, where its seven columns no longer fit next to the sidebar. On tablets it used to scroll sideways with the actions out of view.
- Publish: titles are left-aligned. Every pending change has its checkbox, and a change that cannot go out yet shows it disabled, with the reason as its description. Long titles push the meta to the next line instead of overlapping it. A disabled checkbox now looks disabled.
- Version history puts "Ver cambios" and "Restaurar" under every version, aligned with its title, whatever the title's length.
- A wrong two-step code stays in the field, selected so it can be typed over, instead of being cleared and showing "required".
- Page editor:
  - On a phone, the section selector starts on the first section.
  - A section's marks (incomplete, changed, hidden) move under its title instead of squeezing it.
  - The missing fields in the "To publish, fill in" notice are links that wrap with the sentence.
- English panel: the video field's button is named "Choose video for …" and "Change video of …", so its name contains the words it shows, which speech input needs.
- Editors no longer jump after loading:
  - The "To publish, fill in" notice and the per-language counts come with the first render instead of pushing the form down once the check finished.
  - The language dropdown no longer renders wider before PrimeReact mounts, which dropped it to a second line and back.
- Dropdown options are named by what they show, which includes counts such as "faltan 3". The dropdown root drops `aria-activedescendant`, which it does not allow. Calendar days drop `aria-selected` and mark the chosen day as the current date. The month and year buttons are named by the month and year they show.

To update a project: `pnpm up @linkcharsoft/cms@0.19.4`; nothing else.
