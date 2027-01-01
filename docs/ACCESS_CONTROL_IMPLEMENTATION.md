# Access-control implementation notes

This change adds Cloudflare Access JWT verification at the Pages Functions middleware boundary. It is intentionally fail-closed: without the team domain, Access audience and owner allowlist, protected business APIs return HTTP 503 instead of silently remaining public.

## Pages environment variables
Set these in both Preview and Production only after creating a Cloudflare Access application:
- `CF_ACCESS_TEAM_DOMAIN` — HTTPS team domain, no trailing slash.
- `CF_ACCESS_AUD` — exact Access application audience tag.
- `ACCESS_OWNER_EMAILS` — comma-separated owner email addresses.
- `ACCESS_STAFF_EMAILS` — optional comma-separated staff email addresses.

Do not put secrets or tokens in GitHub. Cloudflare Access application policies must restrict the app to the intended identities. Middleware verifies the signed `Cf-Access-Jwt-Assertion` JWT using Cloudflare's published JWKS, checks issuer/audience/expiry, then applies route/method role rules.

## Route matrix
| Route | Owner | Staff |
|---|---:|---:|
| `/api/health` | Public minimal status | Public minimal status |
| `/api/chat` | Yes | POST |
| `/api/tasks` | All implemented methods | GET, POST, PATCH |
| `/api/customers` | All implemented methods | GET, POST |
| `/api/orders` | All implemented methods | GET, POST |
| `/api/diagnostics` | Yes | GET, POST |
| `/api/summary` | Yes | No |
| `/api/ledger` | Yes | No |
| `/api/memory` | Yes | No |
| Unlisted API routes | Yes | No |

## Validation limits
Repository CI checks JavaScript syntax and applies the initial SQL migration to a clean local SQLite database. It does not perform a live Cloudflare Access login, production D1 migration, production data audit, or external provider test. Test Access using an owner and a staff account in a Preview Pages environment before Production rollout.
