# Runbook: common problems and fixes

For whoever looks after the server. Railway: project → website service → **Deployments → View
logs** shows what the app printed. Health check: `https://www.momserastore.in/api/v1/health`.

| What you see | Likely cause | What to do |
| --- | --- | --- |
| Whole site down, health check fails or 503 | Database not reachable | Railway → PostgreSQL service: is it running? Restart it. Check the website's `DATABASE_URL` is `${{Postgres.DATABASE_URL}}`. |
| New deploy never goes live, logs show the pre-deploy step failed | A migration failed (`pnpm db:deploy`) | The old version keeps running. Read the error in the deploy logs; fix and push again. Never edit the database by hand to "make it pass". |
| Deploy fails at build | Code or dependency error | Run `pnpm build` on your laptop; fix what it reports. A network error while downloading packages: just redeploy. |
| Photos broken after a deploy | No volume, or `MEDIA_DIR` wrong | The website service needs a volume mounted at `/data` and `MEDIA_DIR=/data/media`. Photos uploaded before the volume existed are lost: upload them again. |
| Upload fails with "permission denied" / EACCES | The volume is owned by root | Set `RAILWAY_RUN_UID=0` on the website service and redeploy. |
| No enquiry emails | `SMTP_URL` missing or wrong, or no alert address | Dashboard shows each unsent alert with the reason. Check **Settings → Notifications** (alert address) and `SMTP_URL` (`%40` for `@` in the username; correct password; port 465). Then **Send again**. |
| Emails arrive in spam | Domain mail records | With Hostinger mail on Hostinger DNS, SPF and DKIM are added for you; check they exist under DNS records. |
| Custom domain shows 404 or "not found" from Railway | TXT verification record missing | Add the TXT record Railway shows (step 7 of the deployment guide). Wait for DNS. |
| Bare domain (no www) doesn't open | Hostinger can't point the root at Railway | Use Hostinger's redirect from `momserastore.in` to `https://www.momserastore.in`, or move DNS to Cloudflare. |
| Canonical links or sitemap show the wrong address | `SITE_URL` wrong | Set `SITE_URL=https://www.momserastore.in` (no trailing slash) and redeploy. |
| Everyone gets "Too many attempts" at once | All visitors share one IP in the app's eyes | The proxy header is wrong: on Railway leave `CLIENT_IP_HEADER` unset (`x-real-ip`); behind Cloudflare's proxy set it to `cf-connecting-ip`. |
| Owner locked out after wrong passwords | Login lockout | Wait for the lockout time (Settings → Security, 15 minutes to start). Another Owner can reset the password under Users. |
| An Owner forgot the password and no other Owner can reset it | | On the server: `railway ssh`, then `pnpm admin:reset-password` (asks the username and a new password). It signs them out everywhere and is written to the activity log. Keep two Owners to avoid needing this. |
| A change in admin doesn't show on the site | Browser cache, or product not public | Reload. Check the product is Published and its category (and parent) is Shown. The site's own cache is cleared on every admin save. |
| Site slow | Database region far from the website | Website and PostgreSQL must be in the same Railway region. |
| Database growing | Normal: enquiries and activity log are kept | Railway → PostgreSQL → metrics. Upgrade the volume if needed. |
| Need to see what changed | | Admin → Administrator → Activity log. |

## Routine

- **Weekly:** `pnpm db:backup` (database) and the photo backup (`docs/backup-restore.md`).
- **Every few months:** restore a backup into a test database to prove backups work.
- **Monthly:** update dependencies on a branch (`pnpm update`), run `pnpm lint && pnpm typecheck &&
  pnpm test && pnpm test:e2e`, then merge and deploy.
- **Before big changes:** take a backup first.
