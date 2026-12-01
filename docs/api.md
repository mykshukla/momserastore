# REST API (SRS 7.2)

Base path: `/api/v1`. Every response is JSON in one envelope:

```json
{ "ok": true, "data": { } }
```

```json
{ "ok": false, "error": { "code": "invalid", "message": "Enter a 10-digit Indian mobile number." } }
```

| Status | Code | Meaning |
| --- | --- | --- |
| 200 / 201 | | Done (201: something was created) |
| 400 | `invalid` | A field is missing or wrong; `message` says which |
| 401 | `unauthenticated` / `invalid_credentials` | Not logged in, or wrong username or password |
| 403 | `forbidden` / `password_change_required` | Logged in without the right, a cross-site request, or a temporary password still to change |
| 404 | `not_found` | No such item, or not public |
| 409 | `conflict` | Clashes with existing data (for example a SKU already used) |
| 422 | `rules` | An enquiry broke a business rule; `error.errors` lists every problem |
| 429 | `rate_limited` | Too many attempts from one address; wait and retry |
| 503 | `unavailable` | Health check: the database is not reachable |

Money is always a string with two decimals (`"1499.50"`), never a number, so nothing is rounded.
There is no maximum price. Dates are ISO 8601 in UTC.

Writes (POST, PUT, PATCH) are refused when sent from another website (Origin check).

---

## Public endpoints (no login)

They return published catalogue data only, never customer details.

### `GET /api/v1/categories`

Shown categories in display order, each with its shown subcategories, `productCount` (shown
products, subcategories included) and `image` (the category's picture, else its first product's).

```json
{ "ok": true, "data": [ { "id": 1, "name": "Stationery & School Supplies", "slug": "stationery-school-supplies", "description": null, "children": [] } ] }
```

### `GET /api/v1/products`

Query (all optional): `q` (name or SKU), `category` (id; includes its subcategories), `price`
(price range id), `availability` (`available` | `out_of_stock` | `enquire`), `featured=1`,
`new=1`, `hide=1` (leave out what is out of stock), `sort` (`newest` | `name` | `price_asc` | `price_desc`), `page` (24 per page).

```json
{ "ok": true, "data": { "rows": [ { "id": 12, "slug": "gel-pen", "name": "Gel pen", "sellingPrice": "10.00", "mrp": "15.00", "minimumQuantity": 5, "availabilityStatus": "available", "isFeatured": false, "isNew": true, "image": { "path": "products/…webp", "alt": "Blue gel pen" }, "hasVariants": false } ], "total": 1, "page": 1, "pageSize": 24 } }
```

Image URLs are `/media/<path>`.

### `GET /api/v1/products/{id}`

One published product with `sku`, `description`, `specifications` (lines of `Label: value`), `category` (with `parent`), `images` (in order)
and active `variants` (`id`, `name`, `value`, `additionalPrice`). 404 if not public.

### `GET /api/v1/price-ranges`

```json
{ "ok": true, "data": [ { "id": 5, "label": "₹501+", "tagline": "Special occasions", "minPrice": "501.00", "maxPrice": null, "productCount": 4 } ] }
```

`maxPrice: null` means no upper limit.

### `POST /api/v1/enquiry-list/check`

Prices and checks an Enquiry List without saving anything. Only ids and quantities are read; any
price or total sent is ignored.

```json
{ "lines": [ { "productId": 12, "variantId": null, "quantity": 5 } ] }
```

Always 200: `data` has `ok`, `lines` (with server prices), `total`, `rules` (`movAmount`,
`movEnabled`) and `errors` (each with `code`, `message`, `productId`, `variantId`). Codes:
`empty_list`, `invalid_input`, `product_unavailable`, `product_out_of_stock`, `variant_required`,
`variant_unavailable`, `below_minimum_quantity`, `below_minimum_order_value`, `value_too_large`.

### `POST /api/v1/enquiries`

```json
{ "name": "Priya Sharma", "mobile": "98765 43210", "city": "Pune", "email": "priya@example.com", "message": "Need by Friday", "marketingConsent": false, "lines": [ { "productId": 12, "quantity": 5 } ] }
```

201: `{ "enquiryNumber": "ME-2026-00001" }`. 400 for a bad field, 422 with `error.errors` when the
list breaks a rule, 429 when rate limited. `mobile`: Indian mobile numbers only. A field named
`website` must be empty (spam trap). `city` is optional (the website form asks for it). The email alert is sent after the response; it never undoes
the saved enquiry.

### `POST /api/v1/bulk-enquiries`

```json
{ "name": "Ravi", "mobile": "7012345678", "occasion": "Birthday", "productOrCategory": "Return gifts for 40 kids", "quantity": 40, "eventDate": "2026-12-20", "budgetPerGift": "75", "message": "", "marketingConsent": false }
```

201 with `enquiryNumber`. No MOV check (the team checks it). `occasion` is optional: `Birthday`,
`Baby shower`, `Naming ceremony`, `Annaprashan` or `Other`.

### `GET /api/v1/health`

`{ "ok": true, "data": { "status": "ok" } }`, or 503 when the database is down. Used by Railway.

Also public, for search engines: `/sitemap.xml`, `/robots.txt`. Photos: `/media/<path>`.

---

## Admin endpoints (login required)

Log in with `POST /api/v1/admin/login`; the response sets an HTTP-only session cookie
(`me_admin_session`) that the other admin endpoints read. Each endpoint also needs the right
shown, checked on the server. Owners have every right.

### `POST /api/v1/admin/login`

```json
{ "username": "owner", "password": "…" }
```

200: `{ "mustChangePassword": false }` and the cookie. 401 `invalid_credentials`, 429
`rate_limited` (too many failed attempts; see Settings → Security).

### Products

| Method and path | Right | Body / query | Returns |
| --- | --- | --- | --- |
| `GET /api/v1/admin/products` | `products.view` | `q`, `category`, `status` (`draft`, `published`, `inactive`), `availability`, `featured=1`, `new=1`, `sort`, `page` (25 per page) | `{ rows, total, page, pageSize }`, all statuses |
| `POST /api/v1/admin/products` | `products.edit` | `name`, `sellingPrice`, `minimumQuantity`, `categoryId`, optional `sku`, `slug`, `description`, `mrp`, `availabilityStatus`, `isFeatured`, `isNew` | 201, the new product (always a draft) |
| `PUT /api/v1/admin/products/{id}` | `products.edit` | The same fields: replaces the details | The product |
| `PATCH /api/v1/admin/products/{id}/status` | `products.publish` | `{ "status": "published" \| "draft" \| "inactive" }` | The product |

Rules: selling price at least ₹1 with no maximum; MRP, if given, not below the selling price; SKU
unique. Images and variants are managed in the admin panel.

### Enquiries

| Method and path | Right | Body / query | Returns |
| --- | --- | --- | --- |
| `GET /api/v1/admin/enquiries` | `enquiries.view` | `q` (enquiry number or mobile), `status`, `from`, `to` (YYYY-MM-DD, India time), `page` | `{ rows, total, page, pageSize }` |
| `GET /api/v1/admin/enquiries/{id}` | `enquiries.view` | | The enquiry with `items` and `remarks` |
| `PATCH /api/v1/admin/enquiries/{id}` | `enquiries.update` | `{ "status"?: "new" \| "contacted" \| "discussion_in_progress" \| "converted" \| "not_interested" \| "closed", "remark"?: "…" }` | The enquiry |
| `GET /api/v1/admin/enquiries/export` | `enquiries.export` | Same filters as the list | CSV file (one row per enquiry) |

Without `enquiries.view_contact`, mobile numbers and emails are masked (`+91 ••••••0011`).

### Settings

| Method and path | Right | Body | Returns |
| --- | --- | --- | --- |
| `GET /api/v1/admin/settings` | Any settings right | | Each section the user may manage: `business`, `enquiryRules`, `notifications`, `security`, `priceRanges` |
| `PUT /api/v1/admin/settings` | The right for each section sent | Any of `business` (`whatsapp`, `phone`, `email`, `address`), `enquiryRules` (`movAmount`, `movEnabled`, `blockedAvailability`), `notifications` (`alertEmail`), `security` (`sessionHours`, `maxFailedAttempts`, `lockoutMinutes`, `enquiryLimit`) | The settings. All sections sent are saved together or not at all |

Example: switch MOV off.

```json
{ "enquiryRules": { "movAmount": "199", "movEnabled": false, "blockedAvailability": ["out_of_stock"] } }
```
