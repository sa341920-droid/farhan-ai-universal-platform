# Security baseline

- Never collect social account passwords or OTP codes.
- Keep provider API keys and admin secrets server-side only.
- Use official OAuth/API integrations and least-privilege permissions.
- Add real owner authentication, MFA, CSRF protection, rate limiting, audit logs,
  input validation, backup encryption, and recovery tests before production.
- Do not claim a repair succeeded until a post-fix test confirms it.
- Require owner approval for payments, publishing, deleting data, changing access,
  or executing code in production.
