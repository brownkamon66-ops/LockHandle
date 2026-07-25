# Real Roblox + Discord developer keys (pre-launch)

LockHandle already has **your own product keys** (`CHECKER_API_KEY`, `PANEL_ACCESS_KEY`). Those are real.

For going public, add **platform developer credentials** from Roblox and Discord.  
**Only you can create these** — Cursor cannot mint Open Cloud or Discord bot secrets for your accounts.

---

## 1) Roblox Open Cloud API key (real)

1. Sign in at [Roblox Creator Dashboard → Credentials](https://create.roblox.com/dashboard/credentials)
2. **Create API Key**
3. Name it e.g. `LockHandle Production`
4. Under **Access Permissions**, enable what you need for user lookup (Users / related read scopes as shown in the dashboard)
5. Set **Accepted IP** carefully:
   - Local testing: your public IP, or temporary broad access while developing
   - Production: only your server’s outbound IP(s)
6. Copy the key **once** and store it:
   - `.env.local` → `ROBLOX_OPEN_CLOUD_API_KEY=...`
   - Vault → **API keys** tab (name: `Roblox Open Cloud`)

LockHandle uses this as `x-api-key` on `users.roblox.com` username lookups.  
Signup claimability still uses Roblox’s validate endpoint (same as the website signup check).

Restart the panel after saving `.env.local`.

---

## 2) Discord bot token (real developer app)

1. Open [Discord Developer Portal](https://discord.com/developers/applications)
2. **New Application** → name `LockHandle`
3. Left nav → **Bot** → **Add Bot** / **Reset Token** → copy token
4. Store it:
   - `.env.local` → `DISCORD_BOT_TOKEN=...`
   - Vault → **API keys** tab (name: `Discord Bot Token`)

### Important Discord limitation

Discord does **not** currently provide an official bot API for “is this @username available?”.  
Community checkers often misuse **user account tokens**, which violates Discord’s Terms.

LockHandle keeps username availability on Discord’s unique-username endpoints.  
Your **bot token** is still valuable for:

- Proving you own a real Discord application
- Future official Discord features (OAuth login, support bots, etc.)
- Admin health check: `GET /api/admin/platform-keys?probe=1`

---

## 3) Verify in LockHandle

As owner/admin (signed in):

```http
GET /api/admin/platform-keys
GET /api/admin/platform-keys?probe=1
```

Response shows `configured: true/false` only — **never** the raw secrets.

---

## 4) Production checklist

| Secret | Env var | Where to create |
|--------|---------|-----------------|
| LockHandle checker | `CHECKER_API_KEY` | You generate (long random) |
| Panel access | `PANEL_ACCESS_KEY` | You generate |
| NextAuth | `AUTH_SECRET` | You generate |
| Roblox Open Cloud | `ROBLOX_OPEN_CLOUD_API_KEY` | create.roblox.com |
| Discord bot | `DISCORD_BOT_TOKEN` | discord.com/developers |

- Never commit `.env.local`
- Use HTTPS in production
- Rotate keys if leaked
- Keep copies in Vault only after unlock
