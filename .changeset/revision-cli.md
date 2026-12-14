---
'@linkcharsoft/cms': patch
---

CLI fixes:

- Each command takes only its own options: `migrations sync --dry-run` no longer writes, `media:pull --dry-run` no longer deletes and `admin --dry-run` no longer creates the superadmin. An unknown flag or one without a value is explained in one line instead of a stack trace.
- `routes`, `import` and `media:pull` read a `tsconfig.json` with comments and trailing commas; `routes` takes the proxy matcher in any quotes a formatter leaves; the keepalive check takes a workflow checked out with CRLF line ends; env files drop inline comments as dotenv does.
- `init` writes `media:pull` on the same `amplify.yml` build line as the build, inside its `|| build:report --failed`, so a failed pull reports the publish as failed instead of unconfirmed. `doctor` warns about the old layout.
- An import's `transform()` counts in the plan and the summary.
- `media:pull` skips a path that isn't a library file.

To update a project: if `doctor` warns about `amplify.yml`, move `linkchar-cms media:pull` into the build line as the README shows.
