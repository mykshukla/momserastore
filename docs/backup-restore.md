# Backup and restore (SRS 13)

Two things need backing up: the **database** (products, categories, enquiries, users, settings,
page text) and the **photos** (files on the Railway volume at `/data/media`).

Backups contain customer names, mobile numbers and emails. Keep them private: not in email,
WhatsApp or a shared folder. Keep at least one copy off Railway (your laptop, an encrypted drive).

## Automatic backups on Railway

Railway backs up a volume (the database's volume and the photo volume) on a schedule: daily (kept
6 days), weekly (kept 27 days) and monthly (kept 89 days). Turn them on for **both** volumes:
Railway → the service → its volume → **Backups**. Railway's documentation does not say which plans
include this; if the button is missing on your plan, rely on the manual backups below.

Railway backups restore only into the same project. That is why you also keep your own copy.

## Manual database backup (do this weekly and before big changes)

1. Railway → PostgreSQL service → **Settings → Networking → Public Networking** (TCP Proxy) to get
   `DATABASE_PUBLIC_URL`. Railway charges a little for data through this proxy; turn it off again
   after the backup if you like.
2. On your laptop, in the project folder:

   ```bash
   BACKUP_DATABASE_URL='postgres://...the DATABASE_PUBLIC_URL value...' pnpm db:backup
   ```

   It writes `backups/momsera-YYYYMMDD-HHMMSS.dump`. It uses `pg_dump` 17 if installed, otherwise
   Docker (`postgres:17-alpine`), so Docker Desktop must be running.

## Photo backup

With the Railway CLI linked to the website service (see the deployment guide, step 6):

```bash
railway ssh -- tar czf - -C /data media > backups/photos-$(date +%Y%m%d).tar.gz
```

If that command gives an empty or broken file (it depends on the Railway CLI version), use
Railway's own volume tools instead: `railway volume browse` / `railway volume files`, or SFTP to
the volume (see Railway's volume documentation). Check that the file opens before relying on it.

## Restore a database backup

`pnpm db:restore` replaces the data in the target database with the backup, all in one
transaction (a failed restore changes nothing). It asks you to type the database name to confirm.

**Into a test database first** (to check a backup, or to look at old data), on your laptop:

```bash
docker compose exec db psql -U momsera -d postgres -c 'create database momsera_restore'
```

```bash
pnpm db:restore backups/momsera-20261130-101500.dump postgres://momsera:momsera@localhost:5433/momsera_restore
```

**Into production** (after data loss): put the site into a quiet moment, take a fresh backup of
what is there now (so you can go back), then:

```bash
pnpm db:restore backups/momsera-20261130-101500.dump 'postgres://...the DATABASE_PUBLIC_URL value...'
```

Then redeploy the website once (it runs `pnpm db:deploy`, which brings the schema up to date if the
backup is older than the code).

## Restore photos

```bash
railway ssh -- tar xzf - -C /data < backups/photos-20261130.tar.gz
```

## Proof that restore works

Done on 30 Nov 2026 with the scripts above: the e2e test database (with products, images,
enquiries, users and activity log) was backed up, restored into a new empty database, and both were
counted:

| | Products | Images | Enquiries | Enquiry items | Users | Activity log | Total enquiry value |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Original | 33 | 3 | 12 | 6 | 4 | 136 | ₹1,200.00 |
| Restored | 33 | 3 | 12 | 6 | 4 | 136 | ₹1,200.00 |

Repeat this check every few months with a real production backup, into a test database (never
straight into production), so you know the backups are good.
