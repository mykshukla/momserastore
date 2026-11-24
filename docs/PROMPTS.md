# Claude Code prompts: Mom's Era Store (all phases)

## Setup, once

1. Create an empty folder for the project and open it in Claude Code.
2. Put `CLAUDE.md` in the folder's root.
3. Create a `docs` folder and put in it: the SRS PDF renamed to `SRS.pdf`, the final blueprint PDF
   renamed to `BLUEPRINT.pdf`, and this file.
4. Create `public/brand/` and put the logo file(s) there.

Paste one prompt per session. Before moving to the next one: the tests pass, you have tried the
feature yourself in the browser, and the work is committed to git.

---

## Phase S1: catalogue and admin

### S1.1 Project skeleton

```
Read CLAUDE.md, docs/SRS.pdf and docs/BLUEPRINT.pdf fully before doing anything. Then set up the
project skeleton only: Next.js with TypeScript strict and Tailwind, Drizzle with PostgreSQL,
docker-compose for the local database, Vitest, Playwright, lint and typecheck scripts, and the folder
layout from CLAUDE.md. Read the bundled Next.js docs first, as CLAUDE.md says. Add the brand colours
as theme tokens. No features yet. Finish by running lint, typecheck and one trivial passing test and
show me the output. Then tell me in plain steps how to run the site on my computer.
```

### S1.2 Database schema

```
Implement the database schema from SRS section 8 as a Drizzle schema with migrations: category
(with parent for subcategories), product, product image, product variant, enquiry, enquiry item,
business settings, admin user, enquiry remarks, price range (max nullable = no upper limit), plus
role, role_permission, admin session and audit_log for docs/decisions.md D-001. Prices are
numeric(12,2) with no upper limit.
Add the fields the SRS needs elsewhere (publication status, availability status, featured and new
flags, display order, alt text). Add indexes for the filters in SRS 3.4. Add a seed that creates
the default settings (MOV 199, enabled), the example categories from SRS 3.2, and the four seeded
roles from D-001 (Owner as a protected system role). List anything in
the SRS you found ambiguous instead of deciding it yourself.
```

### S1.3 Admin login, users, custom roles and permissions

```
Build admin authentication: login page, Argon2 password hashing, secure session cookie, logout,
rate limiting on login attempts, and one server-side guard used by every admin page, admin API
route and server action that checks both login and a named permission. Add a command that creates
the first Owner from a prompt, so no default password exists. Then build docs/decisions.md D-001:
permission keys defined in code; Roles screen where the owner creates, edits and deletes custom
roles by ticking permissions; Users screen to add a user with a one-time temporary password that
must be changed at first login, change role, reset password, deactivate and sign out everywhere;
an append-only activity log; a login history. Build the admin sidebar from docs/decisions.md
D-003: an expandable Administrator menu (Users, Roles, Rights matrix, Activity log, Login history),
each its own page, and an expandable Settings menu whose submenus appear in the phases that build them. Tests first: admin pages and admin API routes
reject requests without login; a logged-in user without the permission is rejected by the server
even when calling the route directly; a wrong password does not log in; the stored value is a
hash, never the password; the Owner role cannot be edited or deleted; the last active Owner cannot
be removed, demoted or deactivated; a role in use cannot be deleted; deactivating a user ends their
sessions at once; changing a role's permissions applies on the user's next request; every user,
role and permission change writes an audit entry.
```

### S1.4 Category and product management

```
Build the admin screens from SRS 6.2 and the category rules in SRS 3.2: create, edit, reorder,
activate and deactivate categories and subcategories; create, edit, publish, draft and deactivate
products; selling price, optional MRP, per-product minimum quantity, availability, variants,
featured and new-arrival flags; upload and reorder multiple images with alt text, validating type
and size and resizing with sharp; search, sort and filter the product list. Tests first, from SRS
section 12: a product priced 500 and one priced above 1,000 both save; nothing in the form, server
or database imposes a maximum price; an executable file cannot be uploaded.
```

### S1.5 Public catalogue

```
Build the public pages from SRS sections 3 and 10: All Products with search, filters, sorting and
pagination; Category and Subcategory pages; Shop by Price with ranges read from settings and no
upper limit; Product Details with images, price, MRP, minimum quantity, variants and availability.
Add the public REST endpoints from SRS 7.2 under /api/v1 (categories, products, product by id,
price ranges) with one consistent JSON envelope. Tests first: a published product appears and a
draft or deactivated one does not, on pages and in the API; the API never returns unpublished data.
Use the logo from public/brand unchanged. Mobile first.
```

## Phase S2: enquiry system

### S2.1 Enquiry List and validation

```
Build the Enquiry List from SRS 4.1 (add, change quantity, remove, show indicative price, minimum
quantity and line value, combined indicative value, no login) and the server validation in SRS 4.2
as a tested module. Tests first, exactly from SRS section 12: MOQ 5 with quantity 4 is blocked with
a clear message; MOQ 1 with quantity 1 passes; totals of 150 and 198 are blocked when MOV is 199;
exactly 199 passes; a tampered browser price or total is ignored and recalculated; an inactive or
invalid product id is rejected; changing or disabling MOV in settings applies immediately.
The list must be clearly labelled as an enquiry with an indicative value, never as a cart or order.
```

### S2.2 Enquiry forms and WhatsApp link

```
Build the enquiry form (SRS 4.3), POST /api/v1/enquiries, the bulk and return-gift form (SRS 4.5)
with POST /api/v1/bulk-enquiries, and the WhatsApp deep link with a URL-encoded prefilled message
listing product names, ids, indicative prices and quantities (SRS 4.4). Saving an enquiry and its
items is one transaction with name and price snapshots and a generated enquiry id (SRS 7.3). Add
admin notification of new enquiries; if it fails the enquiry stays saved and the failure is logged
and shown in admin. Add rate limiting and a honeypot field on both forms. Add the optional
"send me offers on WhatsApp" tick, never pre-ticked, and store the choice with the enquiry.
Tests first: valid enquiry saves with items and an id; a failing notification does not lose it;
a partial failure leaves no half-saved enquiry.
```

### S2.3 Enquiry management in admin

```
Build SRS 6.3 and 6.1: the admin dashboard with product, category and enquiry counts and quick
links; the enquiry list with search by enquiry id or mobile number and filters by date and status;
the enquiry detail with customer details and line items; status changes using the six statuses in
SRS 4.6; internal remarks with author and time; export to CSV. Add the admin enquiry endpoints
from SRS 7.2. Tests first: customer details are never returned by any public endpoint; export
contains exactly the filtered enquiries.
```

## Phase S3: content, SEO and launch

### S3.1 Content and settings

```
Build SRS 6.4 and the remaining pages in SRS section 10: the home page with all nine sections from
SRS 3.1, About Us, Contact Us, and the four policy pages, all editable from admin; settings for
WhatsApp number, phone, business email, MOV amount and on/off, notification settings and price
ranges; the settings endpoints from SRS 7.2. Nothing on these pages is hardcoded. Test: the owner
can change every piece of visible business text and every setting without a code change.
```

### S3.2 SEO, performance, accessibility

```
Implement SRS 9.1, 9.2 and 9.4: SEO-friendly URLs, unique title and meta description per page, XML
sitemap, robots.txt, canonical tags, social sharing metadata, product structured data; image
resizing and modern formats, lazy loading, pagination, caching; keyboard access, visible focus,
form labels and clear validation messages. Run Playwright checks at phone, tablet and desktop
widths and fix what breaks. Report measured results, not assumptions.
```

### S3.3 Deployment and handover

```
Prepare production per SRS section 13: deployment guide for the hosting I choose, HTTPS, environment
configuration guide, database backup and a restore I can actually run, API documentation, an admin
user guide in simple English, a list of third-party libraries with licences, and a runbook for
common problems. Do not deploy anything yourself; write the steps and wait for me.
```

---

# AI CRM phases

Start these only after the website is live and enquiries are arriving. Before prompt 0.1, add the
"AI CRM rules" section of the blueprint (section 8) to CLAUDE.md and remove the line that says not
to build the CRM.

## Phase 0: CRM foundation

### 0.1 CRM schema and worker

```
Read section 8 of docs/BLUEPRINT.pdf. Add the CRM tables from blueprint section 6 as Drizzle schema
with migrations, including every unique constraint named there. Add pg-boss and a separate worker
process started with its own command. Link every existing enquiry to a contact by normalised phone
number (libphonenumber-js). Tests: the unique constraints on inbound event id and outbound
idempotency key reject duplicates; two enquiries from the same number share one contact.
```

### 0.2 Simulator channel and inbound flow

```
Build the channel adapter interface and a simulator adapter, plus an admin page where I can type
as a customer from a chosen phone number and watch the conversation. Implement the inbound flow in
blueprint section 8.1, steps 1 to 4 (no AI yet). Tests first: the same inbound event delivered
three times stores one message; STOP writes a suppression and cancels everything pending for that
contact.
```

### 0.3 Outbox and dispatch

```
Build the outbox and the dispatch worker from blueprint section 8.1 step 8 with the status
lifecycle in section 6. No module may call a channel adapter directly. Tests first: a worker killed
between claim and send, then restarted, sends exactly once; a suppressed contact is never sent to
even if the message was already ready; a provider timeout becomes unknown_outcome and is not
retried automatically; free text outside the 24-hour window is blocked.
```

### 0.4 Inbox and human takeover

```
Add an Inbox to the admin panel: conversation list, conversation view with the linked enquiries,
agent reply box, and takeover. Replying sets owner = human and pauses AI for that conversation; a
button hands it back. Every agent action writes an audit event. Playwright tests for reply and
takeover.
```

## Phase 1: product questions

### 1.1 Knowledge and catalogue search

```
Build knowledge ingestion (upload TXT, PDF, CSV; draft then published; expiry date; chunks with
embeddings in pgvector behind an embeddings adapter) and a catalogue search tool where category,
price range and availability filters run in SQL and vector similarity only ranks what survives.
Tests: a budget and category query returns only matching published products; no match returns an
empty result, never the whole catalogue; unpublished products never appear.
```

### 1.2 AI turn

```
Build the AI turn from blueprint sections 8.1 to 8.3: context builder, LLM adapter with the model
id from an environment variable, Zod-validated Decision, validators, tools (catalogue_search,
product_lookup, build_enquiry_link, stage_change), the stale-version check before commit, handoff
tasks and the usage ledger. Tests first: no price, minimum quantity or availability is stated
unless product_lookup returned it in the same turn; the AI never says an order is confirmed;
instructions hidden in a product description or customer message are ignored; a human reply during
generation discards the AI reply; questions about final price, delivery or payment create a handoff.
```

### 1.3 Evaluation harness

```
Build an evaluation runner: scripted multi-turn conversations in YAML with expected properties
(must mention, must not mention, must hand off), run against the real AI turn on the simulator,
with a report of pass rate by category. Write 30 starter cases: product search, MOQ and MOV
questions, no match, unavailable product, false premise, prompt injection, request for a human,
STOP. I will add more.
```

## Phase 2: enquiry follow-up and broadcast

### 2.1 Sequence engine and enquiry follow-up

```
Build versioned sequences with steps, enrollments and durable timers on pg-boss, quiet hours in the
store's timezone, and stop conditions re-checked before every step. Add two sequences: enquiry
acknowledgement (sent when an enquiry is saved) and silent-enquiry follow-up (for enquiries still
New or Contacted after a configurable delay). Add a sequence editor in admin. Tests first: a
customer reply stops the follow-up; an enquiry marked Converted, Not Interested or Closed stops it;
no WhatsApp consent means no enrollment; timers survive a worker restart; the AI can set Contacted
but only an admin can set Converted.
```

### 2.2 Broadcast

```
Build broadcasts: segment builder (AND across fields, OR within a field) over contacts and their
enquiries, template management, scheduled campaigns on a separate throttled queue so interactive
replies are never delayed, and a per-campaign report. Only contacts with marketing consent are
eligible. Tests first: suppressed and non-consented contacts are excluded and counted as excluded;
an opt-out arriving mid-campaign blocks that contact's queued message; the report shows sent,
delivered, read, replied, failed and excluded as separate numbers.
```

## Phase 3: real WhatsApp

```
Implement a WhatsApp Cloud API channel adapter behind the existing adapter interface: webhook
signature verification, inbound message parsing, send text, template and interactive messages,
delivery status callbacks, template sync. Before writing code, read Meta's current Cloud API
documentation and list any rule that conflicts with our dispatch checks, including how one number
can be shared between the WhatsApp Business app and the API. Keep the simulator as the default in
development and tests. Pilot with our own consenting numbers only.
```

## After every phase

```
Review this phase against docs/SRS.pdf and CLAUDE.md. List each relevant acceptance test from SRS
section 12 and whether it passes, each rule in CLAUDE.md and where it is enforced, and anything you
built that the SRS did not ask for. Do not fix anything yet, just report.
```
