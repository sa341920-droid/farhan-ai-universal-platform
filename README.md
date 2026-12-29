# FARHAN AI — Universal Platform Starter

Owner: Farhan Abbas

This is a fresh starter package. It is not a production-ready or 100%-secure autonomous platform.
It includes a responsive dashboard shell, a basic health endpoint, a D1 schema foundation,
and deployment notes. Provider APIs, secure owner authentication, real social publishing,
payment processing, scheduled jobs, and autonomous repair require configuration and testing.

## Deploy
1. Create a private GitHub repository named `farhan-ai-universal-platform`.
2. Upload the CONTENTS of this folder to the repository root (not the outer folder itself).
3. Create a Cloudflare Pages project connected to that repository.
4. Set build command to blank and output directory to `public`.
5. Create a Cloudflare D1 database and execute `schema.sql`.
6. Bind the D1 database to Pages Functions using variable name `DB`.
7. Configure a server-side secret `ADMIN_SECRET` before enabling admin endpoints.
8. Test `/api/health`.

Never put API keys or admin secrets in `public/` files or commit them to GitHub.
