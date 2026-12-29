# Deployment checklist

## Use Cloudflare Pages (not Workers standalone deploy)
- GitHub repository: `sa341920-droid/farhan-ai-universal-platform`
- Framework preset: None
- Build command: blank
- Build output directory: `public`
- Root directory: `/`

## D1
- Create D1 database `farhan-ai-db`.
- Bind it to Pages Functions as `DB`.
- Replace placeholder `database_id` in wrangler.toml with the actual D1 ID if using Wrangler configuration.
- Apply `migrations/0001_initial.sql`.

## AI
- Add Workers AI binding `AI` if supported by the Pages project configuration.
- Add optional encrypted secrets: `GEMINI_API_KEY`, `DEEPSEEK_API_KEY`, `OPENAI_API_KEY`.

## Verify
- Open `/api/health`.
- Open `/api/diagnostics`.
- Confirm D1 check passes.
- Test task/customer/order/ledger creation from dashboard.
- Test AI only after a provider is configured.
- Configure authentication before exposing private business data.
