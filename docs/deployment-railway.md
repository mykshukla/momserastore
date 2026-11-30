# Deploying Mom's Era Store on Railway (SRS 13)

This guide puts the website, its PostgreSQL database and the product photos on
[Railway](https://railway.com), with the domain and email at Hostinger. You do each step yourself;
nothing here has been deployed for you.

It was checked against Railway's documentation on 29 Nov 2026, and the Docker image was built and
run locally the same way Railway runs it (fresh database, pre-deploy command, first Owner, health
check). Screens on Railway and Hostinger change over time: if a button has moved, look for the same
words nearby.

**Costs to expect:** Railway has a trial and then a paid plan (around US$5 a month at the time of
writing, charged by use; check railway.com/pricing). A domain is roughly ₹100–1,000 a year.
Hostinger email is optional.

**Time:** about one to two hours, plus waiting for DNS (minutes to a few hours, at most 72).

---

## What you need first

- A GitHub account, and the code in a **private** GitHub repository (step 1).
- A Railway account (sign up with GitHub).
- Your domain at Hostinger, for example `momserastore.in`.
- Optional: a Hostinger mailbox for alerts, for example `alerts@momserastore.in`.
- On your laptop: this project, Docker Desktop and pnpm (only for backups and checks).

---

## 1. Put the code on GitHub

1. On github.com, **New repository**, name it `momserastore`, choose **Private**, and do not add
   a README.
2. In the project folder on your laptop, connect it and push (GitHub shows these commands too):

   ```bash
   git remote add origin https://github.com/YOUR-NAME/momserastore.git
   ```

   ```bash
   git push -u origin main
   ```

`.env`, `backups/`, uploaded photos and test results are in `.gitignore`, so no secrets or customer
data are pushed.

## 2. Create the Railway project and database

1. On railway.com: **New Project → Deploy from GitHub repo →** choose `momserastore`. Allow
   Railway to read the repository when GitHub asks.
2. Railway finds the `Dockerfile` and builds with it. The first build may fail because there is no
   database yet. That is fine.
3. In the same project: **+ New (Create) → Database → PostgreSQL**. Railway creates it with its
   own password.
4. Region: open each service's **Settings → Region** and pick the one closest to India
   (Singapore at the time of writing). Put the website and the database in the **same** region.

## 3. Add the photo disk (volume)

1. Open the website service (named after the repository) → right-click or **+ New → Volume** and
   attach it to the website service.
2. **Mount path:** `/data`
3. Photos are saved in `/data/media`. Without the volume, every upload disappears on the next
   deploy.

Railway's notes on volumes: a service with a volume runs as one copy (no replicas) and has a few
seconds of downtime during each redeploy. That is expected for this site.

## 4. Set the variables

Website service → **Variables** → add (see `docs/environment.md` for details):

| Name | Value |
| --- | --- |
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (type it exactly; `Postgres` is the database service's name, so change it if you renamed the service) |
| `SITE_URL` | `https://www.momserastore.in` (your real domain, with `www`) |
| `MEDIA_DIR` | `/data/media` |
| `SMTP_URL` | see step 8 (leave it out for now if you like) |
| `SMTP_FROM` | `Mom's Era Store <alerts@momserastore.in>` |

Do not set `PORT`: Railway sets it, and the app listens on it.

## 5. Deploy settings

Website service → **Settings → Deploy**:

| Setting | Value |
| --- | --- |
| Pre-deploy command | `pnpm db:deploy` |
| Healthcheck path | `/api/v1/health` |
| Restart policy | On failure |

`pnpm db:deploy` runs before every new version goes live: it applies new database migrations and
the starting data (safe to run again; it never overwrites what you changed). If it fails, Railway
does not switch to the new version, so the old one keeps running. The health check only answers
"ok" when the database is reachable.

Then **Deploy** (or push any commit). Watch **Deployments → View logs**: you should see
`Migrations applied.`, `Seed done.`, and then the app starting. The service gets a temporary
address like `momserastore-production.up.railway.app` (**Settings → Networking → Generate
Domain**) to test with before your own domain works.

## 6. Create the first Owner

There is no default admin password. Create the Owner once, from a terminal on your laptop:

1. Install the Railway CLI and log in (see railway.com/docs/cli):

   ```bash
   npm install -g @railway/cli
   ```

   ```bash
   railway login
   ```

2. In the project folder, link it to your Railway project and website service:

   ```bash
   railway link
   ```

3. Open a shell inside the running website and create the Owner. It asks for a username, a name
   and a password (typed twice, not shown):

   ```bash
   railway ssh
   ```

   ```bash
   pnpm admin:create-owner
   ```

4. Open `https://<your temporary railway address>/admin/login` and log in. It refuses to create a
   second Owner this way; add other people under **Administrator → Users**. Make a second Owner
   soon, so one of you can always reset the other's password. (If an Owner is ever locked out with
   nobody to help, `railway ssh` and `pnpm admin:reset-password` set a new one.)

## 7. Connect your domain (Hostinger DNS)

Railway needs a **CNAME** for the address and a **TXT** record to prove the domain is yours.
Hostinger cannot point the bare domain (`momserastore.in`, without `www`) at Railway, because it
does not support CNAME flattening at the root. So the site runs at `www`, and the bare domain
redirects to it.

1. Railway → website service → **Settings → Networking → Custom Domain** → enter
   `www.momserastore.in`. Railway shows a CNAME target (like `abc123.up.railway.app`) and a TXT
   record.
2. Hostinger → **Domains → your domain → DNS / Nameservers → DNS records**:
   - Add **CNAME**: name `www`, target the value Railway showed. Delete any old `www` record first.
   - Add **TXT**: the name and value Railway showed.
3. Hostinger → **Domains → Redirects** (or "Forwarding"): redirect `momserastore.in` to
   `https://www.momserastore.in` (permanent, 301).
4. Wait until Railway shows the domain as active. It then issues the HTTPS certificate itself.
   This can take from minutes to a few hours (at most 72).
5. Make sure `SITE_URL` is exactly `https://www.momserastore.in`, then redeploy once.

*Other option:* move the domain's nameservers to Cloudflare (free), which can point the bare
domain at Railway. If you use Cloudflare's proxy (orange cloud), set SSL/TLS to **Full** (not
"Full (Strict)") and set the variable `CLIENT_IP_HEADER=cf-connecting-ip`.

## 8. Email alerts (Hostinger mail)

1. Hostinger → **Emails** → create a mailbox, for example `alerts@momserastore.in`. Hostinger adds
   the mail DNS records (MX, SPF, DKIM) for you when the domain is on Hostinger DNS.
2. In Hostinger's email settings, find the **SMTP** details (at the time of writing
   `smtp.hostinger.com`, port `465`, SSL).
3. On Railway, set:

   ```text
   SMTP_URL=smtps://alerts%40momserastore.in:YOUR-MAILBOX-PASSWORD@smtp.hostinger.com:465
   SMTP_FROM=Mom's Era Store <alerts@momserastore.in>
   ```

   Write `@` in the username as `%40`. If the password has `@ : / ? # %` in it, URL-encode them
   too, or choose a password without them.
4. In the admin panel: **Settings → Notifications**, enter the address that should receive the
   alerts (for example your own Gmail) and save. **Settings → Notifications** says "Mail server:
   set up" once `SMTP_URL` is present.
5. Send yourself a test enquiry from the website. If no email arrives, the dashboard lists the
   enquiry with the reason, and has a **Send again** button.

*Free alternative to Hostinger mail:* any SMTP service, for example Brevo's free plan. Put its
SMTP address, login and port into `SMTP_URL` the same way.

## 9. First-day checklist

Tick each one on the live site:

- [ ] `https://www.momserastore.in` opens with a padlock; `http://` and the bare domain redirect to it.
- [ ] `https://www.momserastore.in/api/v1/health` shows `"status":"ok"`.
- [ ] Log in as the Owner. **Settings → Business details**: WhatsApp, phone, email, address.
- [ ] **Content → Home page** and **Content → Pages**: replace the starting text. The four policy
      pages start as placeholders: write the real Privacy, Terms, Shipping and Return policies.
- [ ] **Settings → Enquiry rules**: MOV amount and on/off. **Settings → Price ranges**.
- [ ] Add a category and a product with a photo; publish it; see it on the site.
- [ ] Redeploy once (Deployments → Redeploy) and check the photo is still there (volume works).
- [ ] Send a test enquiry and a bulk enquiry; check the email alert and the admin Enquiries page.
- [ ] Take the first backup (`docs/backup-restore.md`) and turn on Railway's volume backups.
- [ ] Google Search Console: add the domain and submit `https://www.momserastore.in/sitemap.xml`.
- [ ] Run Google PageSpeed Insights on the home page and a product page; keep the numbers.

## 10. Updating the site later

Push to `main` on GitHub. Railway builds the new version, runs `pnpm db:deploy`, checks
`/api/v1/health`, and only then switches over. If anything goes wrong:

- **Undo:** Railway → Deployments → an earlier, working deployment → **Redeploy**. Note: this
  does not undo database migrations; schema changes in this project only ever add, so an older
  version keeps working with the newer database.
- Logs: Deployments → View logs. See `docs/runbook.md` for common problems.

## 11. Moving to another host later (for example AWS)

The same `Dockerfile` runs anywhere that runs containers (AWS App Runner, ECS, Lightsail, or a
plain server). Take a database backup and restore it there (`docs/backup-restore.md`), copy the
photos from `/data/media` to the new disk, set the same variables, run `pnpm db:deploy` once,
and change the DNS CNAME to the new address. Photos on a shared object store (S3) would need the
S3-compatible storage adapter, which is not built yet (`src/modules/media/storage.ts`).
