# Environment configuration (SRS 13)

Secrets and server settings live in environment variables, never in the code or the database
(CLAUDE.md). On your laptop they go in `.env` (copy `.env.example`; never commit `.env`). On
Railway they go in the service's **Variables** tab.

Everything else the owner changes (MOV, contact details, page text, limits) is in the admin panel
under **Settings** and **Content**, not here.

| Variable | Needed | Example | What it is for |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes | `${{Postgres.DATABASE_URL}}` on Railway; `postgres://momsera:momsera@localhost:5433/momsera` locally | The PostgreSQL database. |
| `SITE_URL` | Yes, in production | `https://www.momserastore.in` | Public address, used for canonical links, the sitemap and shared images. No trailing slash. Set it as a build variable too (Railway passes variables to the build automatically). |
| `MEDIA_DIR` | Yes, in production | `/data/media` | Folder for uploaded photos. Must be on the Railway volume, or photos disappear on the next deploy. The Docker image already sets `/data/media`. |
| `SMTP_URL` | For email alerts | `smtps://alerts%40momserastore.in:PASSWORD@smtp.hostinger.com:465` | Mail server for new-enquiry alerts. `@` inside the username is written `%40`; other special characters in the password must be URL-encoded too. Empty: alerts are only shown on the admin dashboard. |
| `SMTP_FROM` | For email alerts | `Mom's Era Store <alerts@momserastore.in>` | Sender shown on alert emails. Use the same mailbox as `SMTP_URL`. |
| `CLIENT_IP_HEADER` | No | `x-real-ip` (default) | Header the hosting proxy sets with the visitor's IP, for rate limits and login history. Railway sets `X-Real-IP`. Behind Cloudflare's proxy use `cf-connecting-ip`. Never `x-forwarded-for`: visitors can fake it. |
| `RAILWAY_RUN_UID` | Only if needed | `0` | Set it only if photo uploads fail with a "permission denied" (EACCES) error on the Railway volume. It runs the app as root inside its container. |
| `PORT` | Set by Railway | `8080` | The app listens on it automatically. Don't set it yourself on Railway. |
| `NODE_ENV` | Set by the image | `production` | Turns on secure (HTTPS-only) cookies. |

Local development only: `E2E_DATABASE_URL` (default: `DATABASE_URL` with `_e2e` added to the name).

## Generating values

- **Database password:** Railway creates it; you never type it.
- **SMTP password:** the mailbox password from Hostinger (or an app password from your mail
  provider). Changing it later means changing `SMTP_URL` and redeploying.
- **Admin passwords:** not environment variables. The first Owner is created with
  `pnpm admin:create-owner`; everyone else is added in the admin panel.
