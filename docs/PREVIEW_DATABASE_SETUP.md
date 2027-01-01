# Preview database isolation

The Pages project uses separate D1 databases for preview and production.

- Preview binding `DB`: `farhan-ai-platform-preview`
- Production binding `DB`: existing production database (unchanged)

The v2 workspace migration `migrations/0002_v2_workspace_foundation.sql` has been applied to the isolated preview database only. Do not point preview back at the production database or apply preview migrations to production without an owner-approved backup, compatibility review, and migration plan.

The preview database starts empty. Configure the preview-only `OWNER_SETUP_KEY` secret before using first-time owner setup. Never commit setup keys, passwords, API keys, or provider tokens.

This separation prevents preview testing and schema changes from writing to the production database. It does not by itself certify all application workflows or external integrations.
