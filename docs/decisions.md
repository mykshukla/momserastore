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
- Fonts: the scaffold's Geist at first; replaced by the design's Figtree and DM Serif Display (D-020).
- Favicon: `src/app/icon.png` is an unchanged copy of the brand logo (see D-019).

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

### D-007 Catalogue rules answered by the owner (before S1.4)

- Date: 27 Nov 2026. Decided by: owner (open questions 7, 8, 9, 10, 11, 12, 13).
- Minimum selling price is ₹1 (no ₹0 or paise-only prices). Still no maximum.
- Categories have exactly two levels: category → subcategory. A subcategory cannot have children.
- A product may sit in a top category or in a subcategory. A top category's page shows the products
  of the category and of its subcategories.
- Deactivating a category hides it and all its products (including those in its subcategories)
  from the public site and API. Product statuses are not changed, so reactivating brings them back.
- A new product's availability defaults to "Available".
- MRP, when given, cannot be lower than the selling price.
- SKU is optional, but when given it is unique.
- S1.4 changes the database checks to match (selling price `>= 1`, MRP `>= selling price`).

### D-008 Catalogue and media (S1.4)

- Date: 27 Nov 2026. Decided by: Claude Code during S1.4; change on request.
- Library added: `sharp` 0.35 (CLAUDE.md names it for image resizing; checked its current API).
- Uploads: JPG, PNG or WebP only, up to 5 MB, one image per upload with required alt text. The
  extension, the declared type and the real content (read by sharp) must all agree, so an `.exe`
  or an SVG renamed to `.jpg` is refused. Every image is re-encoded by sharp to WebP, at most
  1600 px on its longest side, without metadata; the uploaded bytes are never stored.
- Storage adapter: local disk (`MEDIA_DIR`, default `storage/media`, git-ignored). File names are
  random and made by the server; reads refuse any other key shape (no path tricks). Images are
  served by `/media/...` with a one-year cache. The S3-compatible adapter comes with hosting in S3.3.
- Server Actions accept bodies up to 6 MB (`next.config.ts`) for the image upload.
- Admin forms keep what was typed when the server answers with an error (no automatic React reset).
- Prices: only `>= 1` and `MRP >= selling price` (D-007); no maximum anywhere. Amounts are checked
  and compared as integer paise and stored as exact strings. The amount format allows up to
  10 rupee digits, which is the `numeric(12,2)` capacity, not a business limit.
- SKU is stored in capital letters, so `btl-01` and `BTL-01` count as the same SKU.
- Product web addresses come from the name; a repeated name gets `-2`, `-3`. Category names must
  be unique (their web address would clash).
- New products are saved as drafts. Publish, move to draft and deactivate need
  `products.publish`; editing details, images and variants needs `products.edit`; categories need
  `categories.manage`. Every change writes an activity log entry.
- Reordering (categories and images) uses "Move up / Move down" buttons, which work by keyboard.
- Categories cannot be deleted in S1.4 (the SRS asks for activate and deactivate); category images
  are not built yet (no screen uses them before the home page in S3.1).
- Admin API: `GET`/`POST /api/v1/admin/products`, `PUT /api/v1/admin/products/{id}`,
  `PATCH /api/v1/admin/products/{id}/status`, all through the same guard as the admin pages.

### D-009 Logo usage (before S1.5)

- Date: 27 Nov 2026. Decided by: owner (open question 6).
- Header: the horizontal logo `public/brand/logo-new.png`.
- Browser icon and social sharing image: the transparent square logo
  `public/brand/logo-1024x1024-transparent.png`.
- Both are used exactly as supplied: no redrawing, recolouring, cropping or stretching.
- Replaced by D-019: four of the supplied files turned out to be another company's logo.

### D-010 Public catalogue (S1.5)

- Date: 27 Nov 2026. Decided by: Claude Code during S1.5; change on request.
- One module (`src/modules/catalogue/public.ts`) decides what is public: published products in an
  active category whose parent, if any, is also active (D-007). Pages and the public API both use
  it, and it returns only customer-facing fields (no status, order or timestamps).
- Pages: `/products` (search, category, price range, availability, featured, new arrivals, sort,
  24 per page), `/category/{slug}` for categories and subcategories (a top category includes its
  subcategories' products), `/shop-by-price` (ranges from the database, each linking to
  `/products?price={id}`), `/products/{slug}`. Filters are a plain GET form, so they work without
  JavaScript and the URL can be shared.
- API: `GET /api/v1/categories`, `/api/v1/products`, `/api/v1/products/{id}`,
  `/api/v1/price-ranges`, all in the `{ ok, data }` envelope. A product that is not public gives 404.
- No caching yet: public pages and the API read the database on every request, so a publish,
  deactivation or hidden category shows at once. Caching is part of S3.2 (performance).
- A missing or hidden product or category page shows "not found" with a `noindex` tag but HTTP
  status 200: with Cache Components, Next sends the page shell before the check runs. A real 404
  status needs a check in Proxy; decide that in S3.2 (SEO).
- Product images on the public site go through Next's image resizer (`images.localPatterns`
  allows only `/media/**` and `/brand/**`).
- The header shows the horizontal logo (D-009) and links to All products and Shop by price. The
  card and details page do not have an Enquire button yet: the Enquiry List is S2.1. Contact,
  WhatsApp, the footer links and the real home page come in S3.1; the home page is a placeholder.
- Price ranges are read from the database but cannot be edited in admin until Settings ›
  Price ranges (S3.1).

### D-011 Enquiry rules answered by the owner (before S2.1)

- Date: 27 Nov 2026. Decided by: owner (open questions 1 and 2).
- Availability: only "Out of stock" blocks an enquiry. "Available" and "Enquire for
  availability" can be added to the Enquiry List and submitted. This is stored as a setting
  (CLAUDE.md rule 6), with this as its starting value.
- Variants: when a product has active variants, the customer chooses one in the Enquiry List. The
  variant's extra price is added to the unit price, so it counts in the line value, the combined
  indicative value and the MOV check. The server re-reads the variant and its price from the
  database. The enquiry item stores the variant's name, value and price as snapshots (S2.1/S2.2
  add these columns by migration).

### D-012 Enquiry List and Enquiry rules (S2.1)

- Date: 27 Nov 2026. Decided by: Claude Code during S2.1; change on request.
- The Enquiry List is kept in the visitor's browser (`localStorage`), holding only product id,
  option (variant) id and quantity. No login, nothing reserved, nothing saved on the server.
- Every price, MOQ, availability and total shown in the list comes from
  `POST /api/v1/enquiry-list/check` (an addition to SRS 7.2), which runs the same validation the
  enquiry submission will run in S2.2 (`src/modules/enquiries/validate.ts`). Anything else the
  browser sends is ignored. It refuses cross-site requests and saves nothing.
- Checks, in SRS 4.2 order: product is public (D-010), not blocked by availability (setting),
  option chosen when the product has options, quantity at least the product's MOQ, then the
  combined value against the MOV when MOV is on. MOV is checked once every line is valid.
  Messages name the product and the numbers; a product that is not public is never named.
- Money is computed in integer paise with BigInt: exact, no maximum. A list larger than the
  database can store (₹9,99,99,99,999.99) is refused as too large; at most 100 lines per list.
- Adding a product that is already in the list sets its new quantity (it does not add to it).
- The product card "Enquire" adds the product's minimum quantity; a product with options sends
  the visitor to its page to choose one. Blocked products show no Enquire action.
- Settings › Enquiry rules (`settings.enquiry_rules`): MOV amount (at least ₹1; switch it off
  instead of 0), MOV on/off, and which availability statuses block an enquiry. Stored in
  `business_setting`, read fresh on every check, logged in the activity log.
- Not in S2.1: the enquiry form, saving, the enquiry number and the WhatsApp link (S2.2).

### D-013 Enquiry details answered by the owner (before S2.2)

- Date: 27 Nov 2026. Decided by: owner (open questions 1, 2 and 3).
- Enquiry number: `ME-2026-00001`: "ME", the year, and a number that starts again at 00001 each
  year. It is shown to the customer and included in the WhatsApp message.
- New-enquiry alert: email to the business email. The mail server (SMTP) details are entered in
  Settings › Notifications. Until they are, and whenever sending fails, the enquiry stays saved
  and the alert shows in the admin panel (CLAUDE.md rule 7).
- Mobile numbers: Indian mobile numbers only: 10 digits starting with 6, 7, 8 or 9, with or
  without +91 or a leading 0. Stored as `+91XXXXXXXXXX`.

### D-014 Enquiry forms, saving, alerts and WhatsApp (S2.2)

- Date: 29 Nov 2026. Decided by: Claude Code during S2.2; change on request.
- Library added: `nodemailer` 10 (ships its own types; current docs checked) for the email alert.
- `POST /api/v1/enquiries` and `POST /api/v1/bulk-enquiries` (SRS 7.2) use the JSON envelope:
  201 with the enquiry number, 400 for a bad field, 422 with every rule problem in `errors`, 429
  when rate limited, 403 for a cross-site request.
- The enquiry list is validated again on submit (D-012) and the enquiry, its number and its items
  (name, option, unit price and line value snapshots) are saved in one transaction. The number
  counter is part of that transaction, so a failed save uses no number.
- The email alert runs after the response (`after()`), so it never slows down or undoes a saved
  enquiry. Its result is stored on the enquiry: sent, failed (with the technical reason) or
  not_configured. Failed and not_configured alerts are listed on the admin dashboard with a
  "Send again" button (`enquiries.update`). Logs name only the enquiry number.
- Change from D-013: the mail server login is a secret, so it is in the environment
  (`SMTP_URL`, `SMTP_FROM`), not in Settings (CLAUDE.md: secrets in environment variables only).
  Settings › Notifications holds the email address that receives alerts.
- Settings › Business details exists now with only the store WhatsApp number (needed for the
  WhatsApp link); the other business details join it in S3.1.
- WhatsApp: "Ask on WhatsApp instead" on a valid Enquiry List, and again after sending (with the
  enquiry number). It opens wa.me with the list prefilled and saves nothing. Hidden when no
  WhatsApp number is set.
- Spam: a hidden honeypot field, and at most 10 submissions per 10 minutes per IP address for
  each form (only a SHA-256 of the address is stored, for one day).
- "Send me offers on WhatsApp" is never pre-ticked and is stored with the enquiry.
- Bulk enquiries need name, mobile, what is needed and quantity; event date and budget per gift
  are optional; no MOV check (SRS 4.5).
- Prices now show paise when there are any (₹175.50), whole rupees otherwise (₹1,499).

### D-015 Enquiry management in admin (S2.3)

- Date: 29 Nov 2026. Decided by: Claude Code during S2.3; change on request.
- Enquiries menu: list (search by enquiry number or any 4+ digits of the mobile number; filter by
  status and by date, using India time; 25 per page) and detail (customer details, products with
  the prices saved at the time, status, internal remarks with author and time).
- Rights: `enquiries.view` to see, `enquiries.update` to change status and add remarks,
  `enquiries.export` for CSV. Without `enquiries.view_contact` the mobile number and email are
  masked (`+91 ••••••0011`, `a•••@example.com`) on screen, in the API and in the export.
- Status changes and remarks are written to the activity log; remarks cannot be edited or deleted.
- CSV export (`GET /api/v1/admin/enquiries/export`, an addition to SRS 7.2) takes the same filters
  as the list and contains exactly those enquiries, all pages, one row each with its products in
  one column. Cells a spreadsheet would treat as a formula get a leading apostrophe; the file
  starts with a byte-order mark so Excel shows ₹ and Indian names correctly.
- Admin API: `GET /api/v1/admin/enquiries`, `GET /api/v1/admin/enquiries/{id}` (addition) and
  `PATCH /api/v1/admin/enquiries/{id}` with `status` and/or `remark`.
- Dashboard (SRS 6.1): new and in-progress (Contacted, Discussion in progress) enquiries, product
  counts (total, published, draft or inactive), category and subcategory counts, the five most
  recent enquiries, quick links, and the unsent-alert list (D-014). Each block shows only for
  people with the matching right.
- Public endpoints were checked end to end for customer names, numbers and messages (none found).

### D-016 Content and remaining settings (S3.1)

- Date: 29 Nov 2026. Decided by: Claude Code during S3.1; change on request.
- All visible business text is stored in `business_setting` (no new table): `content.home` and
  one `content.page.*` row per page. The seed gives starting text; the four policy pages start as
  clear placeholders, because legal text has to come from the owner.
- Content › Home page edits the banner headline, text and image, the bulk / return-gift section
  and the "Why Mom's Era" points. Categories, price ranges, featured products and new arrivals on
  the home page come from the catalogue and settings. Category tiles are text only (no category
  images yet; add them if the owner wants pictures).
- Content › Pages edits About Us, Contact Us, Privacy Policy, Terms & Conditions, Shipping &
  Delivery and Return & Cancellation, at `/about-us`, `/contact-us`, `/privacy-policy`, `/terms`,
  `/shipping-delivery`, `/return-cancellation`. Page text is plain text with a tiny format (blank
  line = paragraph, `## ` = heading, `- ` = bullet); no HTML is stored or rendered.
- Settings › Business details now holds WhatsApp, phone, business email and address, shown in the
  header ("WhatsApp us", "Call"), the footer and Contact Us. Settings › Price ranges adds, edits,
  reorders, hides and deletes Shop by Price ranges (blank "To" = no upper limit).
- Settings › Security replaces the fixed values of D-006 and D-014: session length (1–168 h),
  failed logins before lockout (3–20), lockout length (5–1440 min), enquiries per connection per
  10 minutes (1–1000). Read fresh on every login and enquiry.
- `GET`/`PUT /api/v1/admin/settings` (SRS 7.2) return and save the business, enquiry rules,
  notifications and security sections (and list price ranges); each section needs its own right,
  and a PUT saves all sent sections or none.
- Header contact and footer read settings at request time inside Suspense, so the page shell
  stays static. SEO and social settings come with S3.2.

### D-017 SEO, performance and accessibility (S3.2)

- Date: 29 Nov 2026. Decided by: Claude Code during S3.2; change on request.
- Library added: `@axe-core/playwright` 4.14 (development only) for automated WCAG checks.
- Every public page has its own title ("… | Mom's Era Store"), description, canonical link and
  sharing tags (Open Graph, Twitter). Descriptions come from the product, category or page text,
  or from Settings › SEO and social (one site description, `settings.seo`). Filtered and paged
  lists point their canonical link at the plain list. Shared links use the product photo, or the
  transparent square logo (D-009).
- Product pages carry schema.org `Product` data with the indicative price in INR and availability.
- `/sitemap.xml` lists only public pages (built per request); `/robots.txt` keeps search engines
  out of `/admin`, `/api`, `/enquiry-list` and `/enquiry`, which are also marked noindex.
- `SITE_URL` (environment) is the public address used for canonical links and the sitemap.
- Missing or hidden pages: kept as D-010 (a "not found" page marked noindex, HTTP 200). A true
  404 would need a database lookup in Proxy on every product request; not worth it for now.
- Caching: public pages read through cached functions (`src/app/(site)/_data.ts`, one hour,
  tag `public-site`). Every successful admin change (server action or admin API write) clears the
  tag, so the next visit is fresh; the e2e tests for publish, deactivate, hidden categories and
  MOV changes all still pass. Enquiry checks and submissions never use the cache.
- Images: AVIF or WebP at the size each screen needs (`images.formats`); below-the-fold images
  load lazily (Next's default); the banner and main product photo load first.
- Accessibility fixes: orange is no longer used behind or as small text (contrast), public links
  are underlined, and both public and admin pages start with a "Skip to content" link.
- Playwright now runs every test at phone (Pixel 7), tablet (768 × 1024, Chromium) and desktop
  widths. The e2e database raises the per-address enquiry and login limits, because every test
  request comes from one address.
- Measured results are in `docs/performance.md`.

### D-018 Deployment and handover (S3.3)

- Date: 30 Nov 2026. Decided by: owner (Railway for hosting, Hostinger for domain and email,
  no budget for more for now; maybe AWS later) and Claude Code (the details).
- Hosting: Railway runs the website (from the `Dockerfile`), PostgreSQL and a volume at `/data`
  for photos. No code change is needed for photos: the local-disk storage adapter writes to the
  volume. The same image can move to AWS or any container host later.
- Railway's `railway.json` (config as code) is deprecated, so settings are made in the Railway
  dashboard as `docs/deployment-railway.md` lists them.
- Before each deploy Railway runs `pnpm db:deploy` (migrations with drizzle-orm's migrator, then the
  seed); a failure keeps the old version live. `GET /api/v1/health` is the health check.
- `next build` no longer needs a database (Docker builds have none); every database read happens at
  request time.
- Visitor IP: only the header the proxy sets is trusted (`X-Real-IP` on Railway;
  `CLIENT_IP_HEADER` to change it). X-Forwarded-For is never read. This closes the limit noted in
  D-006.
- Domain: Hostinger cannot point the bare domain at Railway, so the site runs at `www` and the bare
  domain redirects (or the DNS moves to Cloudflare).
- Email alerts: Hostinger mailbox over SMTP (`SMTP_URL`), or any SMTP service.
- Backups: Railway's scheduled volume backups plus `pnpm db:backup` to the owner's laptop;
  `pnpm db:restore` restores in one transaction after typing the database name. A full backup and
  restore of the e2e database was run and every table count matched.
- Added beyond the S3.3 prompt: `pnpm admin:reset-password`, a last-resort reset run on the server,
  so a locked-out sole Owner is not stuck.
- Documents: `docs/deployment-railway.md`, `docs/environment.md`, `docs/backup-restore.md`,
  `docs/api.md`, `docs/admin-guide.md`, `docs/runbook.md`, `docs/licences.md`,
  `docs/performance.md`.
- Not done: nothing was deployed (the prompt says to wait for the owner). The S3-compatible storage
  adapter is not built; it is needed only for hosts without a persistent disk.

### D-019 Correct logo (1 Dec 2026)

- Decided by: owner. Found while running the site locally before the first deploy.
- `logo-new.png`, `logo-new.webp`, `logo-1024x1024.png` and `logo-1024x1024-transparent.png`
  showed another company's logo ("International Schooling"), not Mom's Era. D-009 chose them by
  file name without opening them. They are deleted.
- The only logo now is `public/brand/momscare-logo.png` (1254 x 1254, the round "Mom's Era, The
  Era of Care" logo, supplied by the owner). It is used unchanged in the header, the admin panel,
  the login page, the browser icon (`src/app/icon.png`, a byte-for-byte copy) and the social
  sharing image. `NewLogo.png` was the same file and is removed.
- The logo is square, so the header shows it small (80-96 px wide). A wide version for the header
  can be added later if the owner supplies one.

### D-020 Public site follows the owner's design reference (1 Dec 2026)

- Decided by: owner ("jo upload kiya he waise same, jo jo change kr skte ho sb"). The reference is
  the owner's Claude Design file "Moms Era Store" (Home, All products, Product, Enquiry List, Bulk /
  return gift, Enquiry sent). It was shared at the start (S1.1) but could not be opened then, so the
  first build followed a mockup of mine instead. That was a mistake; this replaces it.
- Look: DM Serif Display for headings and Figtree for text (both SIL Open Font Licence, through
  `next/font`); the design's colours, rounded cards and pill buttons; sticky header with logo, menu,
  search and an Enquiry List button with a count; purple top bar; dark footer in four columns.
- Two colours are slightly darker than in the design so small text passes the 4.5:1 contrast check
  (S3.2): orange `#e8743b` becomes `#b8501d`, faint grey `#8d8296` becomes `#7d7287`.
- The enquiry form now sits beside the Enquiry List on one page, as in the design. `/enquiry`
  redirects there. After sending, the "Enquiry sent" screen shows the number, time, contact number,
  value and items.
- Nothing is hardcoded (CLAUDE.md rule 10): the top bar text, the label above the headline, the
  headline (words in `*stars*` show in italic) and the "Why" points (`Title: description`) are under
  Content › Home page; the minimum enquiry value in the top bar comes from Settings › Enquiry rules;
  the menu shows the first two top-level categories from the database.
- Additions beyond the SRS, each optional, through migration `0005_design_fields`:
  - `price_range.tagline`: the small line above a range ("Little treats"), Settings › Price ranges.
  - `product.specifications`: a details table, one `Label: value` per line, under each product.
  - `enquiry.city`: asked on the website form ("helps us quote delivery"); optional in the API so
    existing clients keep working. Shown in the admin enquiry page and the CSV.
  - `enquiry.occasion`: bulk form chips (Birthday, Baby shower, Naming ceremony, Annaprashan, Other).
- Kept from the SRS although the design leaves them out: the optional email field on the enquiry
  form, and "What would you like?" (products or category) on the bulk form (SRS 4.5).
- Category pictures: the category's own picture if set, otherwise the first picture of its first
  product. Where no photo exists yet, a soft striped placeholder is shown, as in the design.
- Product cards show a "% off" badge when the MRP is above the price, otherwise "New" for new
  arrivals; "Hide unavailable items" (`?hide=1`) leaves out what is out of stock.
- The admin panel keeps its layout; only its fonts changed with the site's.

## Open questions (owner to answer before the step named)

None at the moment.

### D-021 Admin users, forgot password and list tables (5 Dec 2026)

- Decided by: owner (asked for in chat, with a mockup). Additions beyond the SRS.
- Users get contact and location details: mobile (Indian, stored as +91…), email (unique,
  lower-cased), address, city, state (fixed list of states and union territories) and pincode.
  All optional except the name. Changes go to the activity log (`user.update`).
- Replaces part of D-001/D-006: when adding a user, the admin types the first password (with
  confirm). The user must still change it at first login. "Reset password" on a user's page still
  gives a one-time temporary password.
- Forgot password: the login page links to a form that takes a username or email. If the account is
  active and has an email, a one-use link valid for 30 minutes is emailed (at most 3 an hour per
  user); only its SHA-256 is stored (`password_reset`). The answer is the same whether or not the
  account exists. Using the link sets the password, closes other open links and signs the user out
  everywhere. Needs `SMTP_URL`; without it no email is sent and the failure is logged without the
  address. Users without an email ask an Owner.
- Password fields have a show/hide (eye) button.
- Admin lists share one set of controls: search, filters, "Showing x–y of n", rows per page
  (10–200) and numbered pages, all in the URL. Users, Login history and Activity log filter and
  page in SQL; Roles and Categories filter and page in memory (short lists; Categories shows 100 per
  page because it is also the ordering screen). Price ranges and Content pages stay as short
  ordered lists without paging.
- "Add" forms on Users (own page), Roles, Categories and Price ranges open from an "+ Add …"
  button at the top instead of sitting open at the bottom.
- Sidebar menus start closed; the menu holding the current page opens itself.
- User rows have Edit, Activate/Deactivate and Delete. Delete is only for a user added by mistake:
  anyone who has already worked in the panel (activity log entries or enquiry remarks) is kept for
  the record and can only be deactivated. Nobody can delete or deactivate themselves, and the last
  active Owner can't be removed.
