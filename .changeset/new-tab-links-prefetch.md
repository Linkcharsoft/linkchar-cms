---
'@linkcharsoft/cms': patch
---

Links that open a new tab no longer prefetch: "Ver sitio" in the header, any `CustomButton` with `target='_blank'` and the sidebar's external items. Prefetching the site's home loaded its stylesheet into the panel, and a few seconds later the browser warned in every panel route that the CSS "was preloaded using link preload but not used". The panel's own links keep prefetching.
