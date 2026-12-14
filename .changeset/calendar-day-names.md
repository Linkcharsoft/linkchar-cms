---
'@linkcharsoft/cms': patch
---

Calendar days are named by their full date in the panel language ("1 de noviembre de 2026", "November 1, 2026") instead of "01/11/2026", so the name contains the day it shows. The name is built from the panel language, the same on the server and in the browser, so the activity calendar keeps rendering on the server.
