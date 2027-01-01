# v2 readiness diagnostics

The unauthenticated GET endpoint `/api/v2/health` returns only non-secret configuration and schema readiness information.

Checks:
- D1 binding presence and read-only connectivity.
- Presence of the owner setup secret (never returns its value).
- Presence of the required isolated v2 tables.

It deliberately does not expose database identifiers, secrets, user data, or session data. It does not run migrations or mutate data. A positive result means only that the v2 owner-setup prerequisites appear present; it is not an end-to-end or production certification.

Test after deploying to an isolated preview:
```sh
curl -i https://YOUR-PREVIEW/api/v2/health
```
Expected JSON includes `checks.schemaReady=true` and an empty `missingTables` array only when the v2 migration has been applied to that preview database.
