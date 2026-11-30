# Mom's Era Store (Project Aster)

Product catalogue and enquiry website for Mom's Era Store, with an admin panel.
An AI CRM is planned for later in the same app; do not build any of it yet.

## Source of truth

1. `docs/SRS.pdf`: Mom's Era Software Requirement Specification v1.0. It wins over everything else.
2. `docs/BLUEPRINT.pdf`: the build blueprint (stack, phases, decisions).
3. This file: rules for working in this repository.

If these disagree, or the SRS is unclear, stop and ask. Do not guess.

## What this site is, and is not

- It captures ENQUIRIES only. The owner confirms real orders by WhatsApp or phone.
- Never build: checkout, payment, order confirmation, customer accounts, stock reservation,
  courier or tracking, coupons. These are out of scope (SRS section 11).
- The "Enquiry List" is not a cart. Its total is always labelled an indicative value.

## Stack (decided, do not change without asking)

TypeScript (strict), Next.js App Router, React, Tailwind CSS, PostgreSQL, Drizzle ORM + drizzle-kit,
Zod, Vitest, Playwright. Package manager: pnpm. Local database: Docker Compose.

- This Next.js version has breaking changes from older ones. Before writing or changing any Next.js
  code, read the relevant guide in `node_modules/next/dist/docs/`. Follow `AGENTS.md` if the scaffold adds one.
- Images: `sharp` for resizing; storage behind an adapter (local disk in development, S3-compatible in production).
- Admin passwords: Argon2 (`@node-rs/argon2`). Never store or log a plain password.
- Before adding any other library, check its current documentation and record the choice in `docs/decisions.md`.

## Commands

- `pnpm dev`: run the site locally
- `pnpm test`: unit and integration tests
- `pnpm test:e2e`: Playwright tests
- `pnpm db:up` / `pnpm db:down`: start or stop the local database (Docker); `pnpm test` needs it running
- `pnpm db:generate` / `pnpm db:migrate`: every schema change goes through a migration
- `pnpm db:seed`: load starting data (safe to run again)
- `pnpm admin:create-owner`: create the first Owner from a terminal prompt (no default password exists)
- `pnpm admin:reset-password`: last-resort password reset from a terminal on the server
- `pnpm db:deploy`: migrations plus seed, run before every deploy (Railway pre-deploy command)
- `pnpm db:backup` / `pnpm db:restore`: database backup and restore (see `docs/backup-restore.md`)
- `pnpm lint && pnpm typecheck`: must pass before a task is called done

## Layout

- `src/app/(site)/`: public pages
- `src/app/admin/`: admin panel
- `src/app/api/v1/`: REST API (the endpoints listed in SRS 7.2, under a `/api/v1` prefix)
- `src/modules/<name>/`: business logic (catalogue, enquiries, settings, content, auth, media), each with tests
- `src/db/`: schema and migrations
- `public/brand/`: the supplied logo files, used exactly as provided
- `docs/`: SRS, blueprint, decisions log, API docs, admin guide

Pages and route handlers stay thin. Rules live in `src/modules` so they can be tested without a browser.

## Business rules that must never be broken

1. Minimum order value (MOV) is a setting, default 199, changeable and switchable on/off in admin
   without a code change. Never hardcode 199 outside the seed.
2. Minimum quantity (MOQ) is per product. There is no global MOQ.
3. There is NO maximum product price: not in forms, not in validation, not in the database.
4. Prices are `numeric(12,2)`. Never do price arithmetic with JavaScript floats; compute in SQL
   or in integer paise.
5. On enquiry submission the server re-reads price, status and MOQ from the database. Any price,
   total or MOQ sent by the browser is ignored.
6. Reject: unknown or unpublished products, unavailable products (per the availability setting),
   any line below its MOQ, and a combined value below the MOV when MOV is enabled.
7. An enquiry and its items are saved in one transaction with name and price snapshots. If the
   notification fails, the enquiry stays saved and the failure is logged and visible to admin.
8. Public endpoints return published catalogue data only, never customer details.
9. Every admin page, admin API route and server action checks authentication AND the specific
   permission on the server (roles are custom, see `docs/decisions.md` D-001). The Owner role always
   has every permission, and the last active Owner can never be removed, demoted or deactivated.
   Hiding a button in the UI is never the access control.
10. Categories, subcategories, price ranges, home page content, contact details and policy pages
    come from the database. None of them is hardcoded.
11. A WhatsApp link opens a prefilled message. It never confirms, saves or promises anything.

## Brand and design

- Brand: Mom's Era Store. Tagline: "The Era of Care."
- Use the logo files in `public/brand/` unchanged. Do not redraw, recolour, crop or stretch them.
- Palette, sampled from the logo (confirm exact codes with the owner): deep purple `#571993`,
  purple `#7522A8`, light purple `#9242C8`, orange `#FE5730`, peach `#FD915E`, blush `#FDF2F3`, white.
- Clean, product-focused, readable. Gradients and animation used sparingly.
- Mobile first. Labels on every form field, visible focus states, alt text on every image.
- Original layout and wording. Do not copy another site's design or text.

## Security

HTTPS-only cookies in production, CSRF protection where applicable, parameterised queries only,
rate limiting on public enquiry endpoints and on admin login, upload checks (type, extension, size,
path) with no executable uploads, secrets in environment variables only, no personal data in logs.

## How to work

- One phase and one prompt at a time, from `docs/PROMPTS.md`. Do not start a later phase early.
- Write the failing test first (acceptance tests are in SRS section 12), then the code.
- If something is ambiguous or seems wrong, stop and ask instead of guessing.
- When finished, report: what was built, which tests pass, what is not covered, and anything you
  added that the SRS did not ask for.
