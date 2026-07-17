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

## API key behavior

- On local trusted requests (`localhost` / loopback / same-origin browser), lookups work without a key.
- Non-local requests require `CHECKER_API_KEY`.

Supported auth headers:

- `Authorization: Bearer <CHECKER_API_KEY>`
- `X-Checker-Api-Key: <CHECKER_API_KEY>`

## Environment variables

Copy `.env.example` to `.env.local` and update values:

- `CHECKER_API_KEY`
- `CHECKER_ALLOWED_ORIGINS`
- `CHECKER_RATE_LIMIT_MAX`
- `CHECKER_RATE_LIMIT_WINDOW_MS`
