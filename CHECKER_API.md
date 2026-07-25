# LockHandle Checker API

Base endpoint:

- `http://127.0.0.1:3000/api/checker`

## Quick checks

- Status/usage response:
  - `GET /api/checker`
- Username lookup:
  - `GET /api/checker?username=exampleName&platform=roblox`
  - `POST /api/checker` with JSON body:

```json
{
  "username": "exampleName",
  "platform": "discord"
}
```

Supported `platform` values:

- `roblox` (default if omitted)
- `discord`

## Security and protection

- Input validation:
  - Roblox: 3-20 chars, letters/numbers/underscore
  - Discord: 2-32 chars, lowercase letters/numbers/`.`/`_` (no leading/trailing/consecutive dots)
- Rate limiting:
  - default: `120` requests per `60` seconds per client
  - response headers include rate-limit values
- Security headers:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: no-referrer`
  - `Cache-Control: no-store`
- CORS:
  - restricted to `CHECKER_ALLOWED_ORIGINS`

## Authentication

Use one of:

1. Signed-in LockHandle session (browser / cookie)
2. Panel password cookie
3. Checker API key (server-to-server) on `/api/checker` only — not on `/api/public/checker`

API key headers (either works):

```http
Authorization: Bearer <CHECKER_API_KEY>
```

```http
X-Checker-Api-Key: <CHECKER_API_KEY>
```

Example:

```bash
curl "http://127.0.0.1:3000/api/checker?username=exampleName&platform=roblox" \
  -H "Authorization: Bearer YOUR_KEY_HERE"
```

### Production notes

- Serve LockHandle over **HTTPS** so `Authorization` / API-key headers are not sent in cleartext.
- Keep `CHECKER_API_KEY` and `PANEL_ACCESS_KEY` in server env only (never `NEXT_PUBLIC_*`, never client bundles).
- Do not log `Authorization`, `X-Checker-Api-Key`, or `X-Api-Key` request headers.
- Rotate keys immediately if they appear in git history, screenshots, or chat logs.

## Roblox lookups

Roblox checks hit public Roblox website APIs (no `.ROBLOSECURITY` / Open Cloud key required):

1. Primary: `POST https://auth.roblox.com/v1/usernames/validate` (CSRF from `auth.roblox.com/v2/login`)
2. Fallback: `POST https://users.roblox.com/v1/usernames/users`

Status mapping:

- `available` — Roblox reports the username as valid / claimable
- `taken` — already in use or otherwise not claimable

## Discord lookups

Discord checks hit public Discord unique-username APIs (no bot/user token required):

1. Primary: `POST https://discord.com/api/v9/unique-username/username-attempt-unauthed`
2. Fallback: `GET https://discord.com/api/v9/unique-username/username-suggestions-unauthed`

Status mapping:

- `available` — Discord reports the unique `@username` as not taken / claimable
- `taken` — already registered, reserved, or otherwise not claimable

Free checker UI uses the same lookup via `POST /api/public/checker` (Roblox only; no credits; IP rate limit + client 3-check freemium gate). Discord checks go through `/api/checker` / panel `/discord`.

## Environment variables

Copy `.env.example` to `.env.local` and update values:

- `CHECKER_API_KEY` — LockHandle API auth for `/api/checker` (not a Roblox or Discord credential)
- `PANEL_ACCESS_KEY` — optional admin panel password (cookie session uses a hash, not the raw key)
- `ROBLOX_OPEN_CLOUD_API_KEY` — real Roblox Open Cloud key (`x-api-key` on users lookup). Create at https://create.roblox.com/dashboard/credentials
- `DISCORD_BOT_TOKEN` — real Discord bot token from the Developer Portal (identity / future features; username availability still uses unique-username APIs)
- `CHECKER_ALLOWED_ORIGINS`
- `CHECKER_RATE_LIMIT_MAX`
- `CHECKER_RATE_LIMIT_WINDOW_MS`
- `PUBLIC_CHECKER_RATE_LIMIT_MAX` (optional; default `20`)
- `PUBLIC_CHECKER_RATE_LIMIT_WINDOW_MS` (optional; default `60000`)

Full setup guide: `PLATFORM_API_KEYS.md`  
Admin status (configured yes/no only): `GET /api/admin/platform-keys`
