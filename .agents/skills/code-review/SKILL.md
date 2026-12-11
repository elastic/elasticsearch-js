---
name: code-review
description: Review elasticsearch-js changes for generated API edits, request types, and tests.
---

`src/api/` is generated from `elastic/elasticsearch-specification`. Do not ask for a hand rewrite of a generated method, name, or description. Flag a manual edit in that tree. Send a spec bug upstream.

Named body fields stay optional. `client.bulk({ body })` must typecheck. A field the server treats as optional must not become required.

Use `npm`, not `yarn` or `pnpm`. A change under `src/` needs `npm run test:property` as well as `npm test`. Tests belong in `test/unit/` and `test/property/`.

Shell and path handling works on Linux, macOS, and Windows.
