# Security and operational safety

- Never commit API keys, passwords, OTPs, private tokens or payment credentials.
- Store provider keys as Cloudflare encrypted secrets.
- Bind D1 as `DB`; bind Workers AI as `AI`.
- Add Cloudflare Access / OIDC authentication before public production use.
- Restrict staff access by role; this starter API is not a complete identity/authorization system.
- Sensitive actions (payments, refunds, social publishing, destructive repairs, staff role changes) must require authenticated owner approval.
- Back up D1 and test restoration regularly.
- Use HTTPS, rate limits, request validation, audit logs and least privilege.
- Diagnostics are read-only. The app does not run arbitrary shell commands or self-modify production code.
- No payment is marked received until a trusted payment provider or owner verifies it.
- No income, uptime, security or AI availability is guaranteed.
