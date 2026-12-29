# FARHAN AI — Universal AI Automation & Online Services Platform

A free-first, Cloudflare Pages + Functions + D1 application foundation for a multilingual AI workspace, business operations, diagnostics, automation and integrations.

## What is included
- Responsive dashboard (English / Urdu / Roman Urdu language selector).
- Server-side AI provider router: Cloudflare Workers AI first, then configured Gemini, DeepSeek and OpenAI providers.
- Provider health/configuration status without exposing secrets.
- D1-backed conversations, memory items, tasks, customers, orders, ledger, diagnostics, audit events and automation schedules.
- Working API endpoints for health, dashboard summary, tasks, customers, orders, ledger, memory, diagnostics and AI chat.
- Safe-by-default design: no automatic destructive repairs, payments, social publishing or external account access without official credentials and explicit approval.
- Cloudflare Pages deployment configuration and D1 migration.

## Important reality check
This is a substantial deployable application foundation, not a claim that every third-party service is already connected or that all features work without credentials. Social platforms, JazzCash/payment gateways, email, external AI APIs and other providers require their own approved API access, secrets and sometimes paid plans. Provider credits do not transfer between services. The app reports missing setup rather than pretending an integration is active.

## Cloudflare setup
1. Create a **Cloudflare Pages** project connected to the private GitHub repository.
2. Framework preset: **None**.
3. Build command: leave blank.
4. Build output directory: `public`.
5. Add a D1 database named `farhan-ai-db`.
6. In Pages → Settings → Functions → D1 database bindings, add binding `DB` and select that database.
7. Apply `migrations/0001_initial.sql` using D1 console or Wrangler:
   `npx wrangler d1 migrations apply farhan-ai-db --remote`
8. Add a Workers AI binding named `AI` if using Cloudflare Workers AI.
9. Optional secrets: `GEMINI_API_KEY`, `DEEPSEEK_API_KEY`, `OPENAI_API_KEY`. Set them as encrypted secrets in Cloudflare Pages settings; never put keys in Git.
10. Redeploy the Pages project.

## Local development
- Install Node.js and Wrangler.
- `npm install -g wrangler`
- `wrangler pages dev public --d1 DB=farhan-ai-db --persist-to .wrangler/state`
- Apply schema locally first with Wrangler D1 migrations.

## Deployment mode
This project is **Cloudflare Pages**, not a standalone Worker. Use the Pages Git integration / Pages deployment. Do not use `npx wrangler deploy` for this project.

## Security
Read `SECURITY.md`. Change admin authentication and add production-grade identity (Cloudflare Access or an OAuth/OIDC provider) before exposing business data publicly. This package intentionally does not include a default password or embedded API key.
