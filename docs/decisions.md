# Decisions log

Every decision that adds to, or interprets, `docs/SRS.pdf` or `docs/BLUEPRINT.pdf` is recorded here,
with its date and who made it. Library choices go here too (CLAUDE.md, "Stack").

## Decided

### D-001 Admin users, custom roles and permissions (addition beyond the SRS)

- Date: 24 Nov 2026. Decided by: owner.
- SRS reference: section 8 lists `ADMIN_USER.role`; section 9.3 asks for server-side authorization on
  every admin endpoint. The SRS does not define roles or permissions. This is an addition.
- What is built:
  - Permission-based access control. Each permission is one fixed key defined in code (for example
    `products.edit`, `products.publish`, `enquiries.view`, `enquiries.view_contact`,
    `enquiries.export`, `settings.edit`, `users.manage`, `audit.view`).
  - Roles are stored in the database. The owner can create, rename and delete roles and tick
    permissions for each role ("custom roles").
  - Seeded roles: Owner, Manager, Catalogue staff, Enquiry staff.
  - The Owner role is a system role: it always holds every permission, cannot be edited or deleted,
    and the last active Owner cannot be removed, demoted or deactivated.
  - A role that is still assigned to a user cannot be deleted.
  - Users: the owner creates staff users with a one-time temporary password that must be changed
    at first login (no default passwords). Owner can change role, reset password, deactivate, and
    sign a user out everywhere. Deactivation ends all that user's sessions at once.
  - Activity log (`audit_log`, append-only): who changed what and when, with before and after values,
    for products, categories, prices, enquiry status, settings, content, users and roles.
  - Whether an enquiry's full mobile number and email are shown is controlled by the
    `enquiries.view_contact` permission; without it they are masked.
- Enforcement: every admin page, admin API route and server action checks the specific permission on
  the server, not only that someone is logged in. The UI hides what a user may not do, but the server
  check is the real control.
- Built in: S1.2 (tables and seed) and S1.3 (guard, Users, Roles, Activity log screens). Later
  prompts attach the right permission to each new screen and endpoint.

### D-003 Admin navigation: Administrator and Settings menus

- Date: 24 Nov 2026. Decided by: owner.
- The admin sidebar has these top-level items: Dashboard, Products, Categories, Enquiries, Content,
  Administrator, Settings. No tabs inside pages for these areas; each submenu item is its own page
  with its own URL.
- **Administrator** (expandable) submenus:
  - Users: list, add, edit role, reset password, deactivate, sign out everywhere.
  - Roles: list, create, rename, delete custom roles.
  - Rights: one matrix of every permission against every role, ticked per role.
  - Activity log: who changed what and when, filterable by user, area and date.
  - Login history: successful and failed logins, with time and IP (no passwords ever logged).
- **Settings** (expandable): everything the owner needs to run the site without a developer.
  Submenus:
  - Business details: store name, phone, WhatsApp number, business email, address, logo choice.
  - Enquiry rules: MOV amount and on/off; which availability statuses can be enquired; accepted
    mobile number formats; enquiry number prefix; WhatsApp-offers tick on/off.
  - Price ranges: Shop by Price ranges (last range may have no upper limit).
  - Notifications: where new-enquiry alerts go, and the list of failed alerts with retry.
  - Home and pages: links to edit home sections, About, Contact and the four policy pages.
  - SEO and social: default title, description and share image.
  - Security: session length, login attempt limit, temporary-password rules.
- Each Settings submenu has its own permission (for example `settings.enquiry_rules`,
  `settings.business`), so a Manager can be allowed some settings and not others.
- Every settings change is saved to the activity log with before and after values.
- Menu items a user has no permission for are hidden; the server still checks (CLAUDE.md rule 9).
- Build order: the sidebar with both menus is built in S1.3 together with Users, Roles, Rights,
  Activity log and Login history. Settings submenus are filled in the phase that needs them
  (Enquiry rules in S2.1, Notifications in S2.2, the rest in S3.1); until then they are not shown.
- Effect on open questions: questions 1, 3 and 5 below become settings. The owner still chooses the
  starting value; the proposals there are used as seed defaults unless the owner says otherwise.

### D-002 Stack interpretations (proposed, confirm or change)

- Admin sessions: own implementation (session table + secure HTTP-only cookie, Argon2 via
  `@node-rs/argon2`), not Better Auth.
- Rate limiting for login and public enquiry endpoints: counters in PostgreSQL (no Redis).
- UI components: shadcn/ui (listed in the blueprint, not in CLAUDE.md's stack).

### D-004 Project skeleton choices (S1.1)

- Date: 27 Nov 2026. Decided by: Claude Code during S1.1; change on request.
- Next.js 16.4 from `create-next-app` with its defaults kept: Cache Components and Partial
  Prefetching on, Tailwind CSS v4 through the `@tailwindcss/turbopack` loader, ESLint 9.
  The scaffold's `AGENTS.md` is kept, as CLAUDE.md asks.
- PostgreSQL driver: `postgres` (postgres.js), the driver Drizzle documents for `drizzle-orm/postgres-js`.
- Local database: `postgres:17-alpine` in Docker Compose on host port 5433, because this machine
  already runs a PostgreSQL on 5432.
- Environment: `.env` (not committed); `.env.example` is committed. drizzle-kit reads `.env` with
  Node's built-in `process.loadEnvFile`, so no `dotenv` dependency.
- Vitest runs in the Node environment only (business rules in `src/modules`); no jsdom or Testing
  Library until a component test needs them. `@types/node` raised to v22 to match Node 22 and Vitest.
- Playwright starts with two projects, phone (Pixel 7) and desktop Chrome; tablet comes in S3.2.
- Fonts: the scaffold's Geist stays for now. Heading font is still to be chosen with the owner.
- Favicon: `src/app/icon.png` is an unchanged copy of `public/brand/logo-1024x1024-transparent.png`.

### D-005 Database schema choices (S1.2)

- Date: 27 Nov 2026. Decided by: Claude Code during S1.2; change on request.
- IDs are integer identity columns. Timestamps are `timestamptz` (UTC).
- Money columns are `numeric(12,2)` read as strings. Checks only set lower bounds (price, MRP,
  variant extra price and range minimum are `>= 0`; MOQ and quantities `>= 1`); there is no upper
  limit anywhere. The maximum a `numeric(12,2)` can hold (9,999,999,999.99) is technical capacity.
- Settings are one row per key with a JSON value; money values are strings (`"199.00"`).
  A small custom `jsonb` column type is used because Drizzle's own `jsonb()` with postgres.js parses
  string values twice (`"199.00"` came back as the number `199`).
- `audit_log` is append-only, enforced by a database trigger (UPDATE, DELETE and TRUNCATE are refused).
- Admin sessions store only a SHA-256 of the cookie token.
- Additions to the SRS 8 table list: `slug` on category and product (SEO URLs, SRS 9.4),
  `image_alt` on category, `display_order` on product and variant, `price_range` (blueprint 6.1),
  `enquiry.type` and bulk fields (SRS 4.5), `enquiry.marketing_consent` (blueprint addition),
  `role`, `role_permission`, `admin_session`, `audit_log`, `admin_user.must_change_password` and
  `last_login_at` (D-001).
- Seed (`pnpm db:seed`, safe to run again; never overwrites owner changes): MOV 199 enabled, the six
  SRS 3.2 categories, the five SRS 3.3 price ranges (last one open-ended), and the four roles.
- Scripts run with `tsx` (needed for the seed and, in S1.3, the create-first-owner command).
- Tests use a separate database (`<name>_test`), migrated before every run; each test runs in a
  transaction that is rolled back. `pnpm test` therefore needs `pnpm db:up` first.

### D-006 Admin login, sessions, users and roles (S1.3)

- Date: 27 Nov 2026. Decided by: Claude Code during S1.3; change on request.
- Sessions live in the database (`admin_session`), 12 hours, cookie `me_admin_session`
  (HTTP-only, `SameSite=Lax`, `Secure` in production). Permissions are read fresh on every request,
  so a role change or deactivation applies on the user's next click. No `use cache: private` for
  admin data: Next's guide suggests it, but it would keep a removed user's view for up to 5 minutes.
- Login rate limit: 5 failed attempts in 15 minutes per username and per IP address, counted from
  `login_attempt` (which is also the Login history screen). An unknown username gets the same
  answer and takes about the same time as a wrong password.
- Temporary passwords: 14 characters, shown once, must be changed at first login. Own passwords:
  at least 10 characters. These and the limits above become Settings › Security values in S3.1.
- Protections beyond the S1.3 prompt: only an Owner can give the Owner role or change an Owner user;
  nobody can deactivate themselves; `roles.manage` lets a role change any role's rights, so it is
  seeded for the Owner only.
- Every module function checks its permission itself (`assertCan`), and every admin page, server
  action and API route checks login on the server (`requireAdmin`, `adminRoute`). Admin API writes
  also refuse cross-site requests (Origin check).
- A user without a permission is sent to `/admin/no-access` (Next's `forbidden()` is still experimental).
- Login, logout and password change end with a full page load instead of a client navigation: in
  e2e the client router replayed a cached redirect from before the change.
- Admin pages use `export const instant = false` (Cache Components): they read the session at
  request time and do not need instant navigation.
- The first Owner is created with `pnpm admin:create-owner` (asks in the terminal; refuses if an
  active Owner exists). There is no default password anywhere.
- E2E runs on its own database (`<name>_e2e`, rebuilt every run) and its own production server on
  port 3100, so it never touches development data.
- Known limit: per-IP limits trust `X-Forwarded-For`; the S3.3 deployment guide must make the
  reverse proxy overwrite it.

## Open questions (owner to answer before the step named)

1. Availability rule (before S2.1): which availability statuses block an enquiry? Proposal: block
   "Out of Stock", allow "Enquire for availability".
2. Variants (before S2.1): does the customer choose a variant in the Enquiry List, and does a
   variant's additional price count towards the indicative value and MOV?
3. Enquiry number format (before S2.2). Proposal: `ME-2026-00001`.
4. New-enquiry alert channel (before S2.2): email (which provider or SMTP?) or something else.
5. Mobile number format (before S2.2): Indian numbers only, or international too?
6. Logo usage (before S1.5): horizontal `logo-new.png` in the header, transparent square
   `logo-1024x1024-transparent.png` for the icon and social image?

7. Zero price (before S1.4): may a product be priced ₹0? The schema allows `>= 0` for now.
8. Category depth (before S1.4): only category → subcategory (two levels), or deeper? The schema
   allows any depth; S1.4 will limit it to two levels unless the owner says otherwise.
9. Products in a parent category (before S1.4): may a product sit directly in a top category, or
   only in a subcategory when the category has subcategories? The schema allows either.
10. Deactivated category (before S1.5): are its published products hidden from the public site too?
11. Default availability of a new product (before S1.4): set to "Available" for now.
12. MRP lower than selling price (before S1.4): reject, or allow? Not checked for now.
13. SKU: assumed unique when given (SRS says optional). Confirm.
