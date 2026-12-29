# Deployment checklist

1. Extract the ZIP on Android using Files/File Manager → Downloads → ZIP → Extract.
2. Open the extracted folder. Select its contents: `public`, `functions`, `docs`,
   `schema.sql`, `wrangler.toml`, `README.md`, and `SECURITY.md`.
3. Upload those contents to the root of a new private GitHub repository.
4. In Cloudflare Pages, connect the repository; build command blank; output directory `public`.
5. Create D1 database `farhan-ai-db`; run `schema.sql`.
6. Add D1 binding named `DB` to Pages Functions.
7. Deploy and open `/api/health`.
8. Do not enable live customer data or payments until authentication and access controls
   have been implemented and tested.
