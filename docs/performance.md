# Performance and accessibility measurements (S3.2)

Measured on 29 Nov 2026 by `e2e/measure.spec.ts` and `e2e/a11y.spec.ts`, against the production
build (`next build && next start`) on the developer's Mac, with the e2e database.

**What these numbers are and are not.** The server and browser are on the same machine and the
network is not slowed down, so a real phone on mobile data will be slower. Use them to compare
changes, not as a promise to visitors. After deployment (S3.3), run Google PageSpeed Insights on the
live site for real-world numbers.

## Pages measured

`/`, `/products`, `/shop-by-price`, `/category/stationery-school-supplies`, one product page and
`/enquiry-list`, each loaded twice in a fresh browser ("first" and "repeat"). Raw results:
`test-results/measurements/<width>.json` after `pnpm test:e2e`.

| Width | Visit | Largest paint (LCP), worst page | LCP, average | Page ready (DOMContentLoaded), worst | First byte, worst | Page weight | Requests |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Phone (Pixel 7) | first | 268 ms | 150 ms | 255 ms | 31 ms | 258–273 KB | 24–30 |
| Phone | repeat | 156 ms | 119 ms | 149 ms | 17 ms | 258–273 KB | 24–29 |
| Tablet (768 px) | first | 184 ms | 124 ms | 138 ms | 14 ms | 258–273 KB | 28–32 |
| Tablet | repeat | 120 ms | 91 ms | 68 ms | 4 ms | 258–273 KB | 28–32 |
| Desktop | first | 104 ms | 81 ms | 40 ms | 3 ms | 258–275 KB | 28–32 |
| Desktop | repeat | 260 ms | 112 ms | 132 ms | 9 ms | 260–273 KB | 28–31 |

Every page is well under Google's "good" LCP threshold of 2,500 ms; the test fails if one is not.
Page weight is almost all the site's JavaScript and fonts, compressed; the e2e products have few
photos, so image weight here is near zero. Product photos are stored at most 1600 px as WebP and
served resized (AVIF or WebP) to the size each screen needs.

## Accessibility

`e2e/a11y.spec.ts` runs axe-core (WCAG 2.1 A and AA rules) at phone, tablet and desktop widths on
11 public pages (home, all products, shop by price, a category, a product, Enquiry List, enquiry
form, bulk form, About, Contact, Privacy) and 9 admin pages (login, dashboard, products, new
product, categories, enquiries, enquiry rules, home content, users).

Result: **0 violations** on every page at every width.

Found and fixed during S3.2:

- White text on the brand orange (`#FE5730`) had a contrast of about 3.1:1 (AA needs 4.5:1): the
  Enquiry List count badge and the home page bulk button now use deep purple / white, and the card
  "Enquire" action uses purple text. The orange stays a brand colour for decoration only.
- Links inside sentences were told apart by colour alone: public links are now underlined.
- A "Skip to content" link is the first thing keyboard users reach on public and admin pages; the
  keyboard test checks it moves focus into the page and that focus is visible.

Automated checks find roughly a third of accessibility problems. A short manual check with a
screen reader (TalkBack or VoiceOver) on the enquiry flow is recommended before launch.
