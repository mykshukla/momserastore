# Third-party libraries and licences (SRS 13)

Produced on 30 Nov 2026 with `pnpm licenses list --prod` (68 packages that run in production).
Regenerate after adding or upgrading a library. All of them allow commercial use.

## Libraries the project uses directly

| Library | What it does here | Licence |
| --- | --- | --- |
| next 16.4.6 | Website and API framework | MIT |
| react, react-dom 19.3.0 | User interface | MIT |
| drizzle-orm 0.45 | Database queries and migrations | Apache-2.0 |
| postgres 4.1 | PostgreSQL driver | Unlicense (public domain) |
| zod 4 | Checking form and API input | MIT |
| @node-rs/argon2 2 | Admin password hashing (Argon2) | MIT |
| sharp 0.35 | Resizing product photos | Apache-2.0 |
| libvips (inside sharp, `@img/sharp-libvips-*`) | Image processing engine | LGPL-3.0-or-later |
| nodemailer 10 | Sending the new-enquiry email | MIT-0 |

Development only (not part of the running site): TypeScript (Apache-2.0), Tailwind CSS (MIT),
ESLint (MIT), Vitest (MIT), Playwright and @axe-core/playwright (Apache-2.0 / MPL-2.0),
drizzle-kit (MIT), tsx (MIT).

## All production packages by licence

| Licence | Count | Packages |
| --- | --- | --- |
| MIT | 48 | next, react, react-dom, zod, @node-rs/argon2, postcss, styled-jsx, Babel and other build helpers |
| Apache-2.0 | 9 | drizzle-orm, sharp, @swc/helpers, playwright-core and others |
| ISC | 5 | semver, lru-cache, picocolors, electron-to-chromium, yallist |
| BSD-3-Clause | 1 | source-map-js |
| 0BSD | 1 | tslib |
| MIT-0 | 1 | nodemailer |
| Unlicense | 1 | postgres |
| CC-BY-4.0 | 1 | caniuse-lite (browser support data) |
| LGPL-3.0-or-later | 1 | libvips (through sharp) |

## Notes

- **libvips (LGPL-3.0)** is used unchanged as a separate, dynamically linked library through
  sharp. That is allowed in closed-source, commercial software; keep its licence notice (it ships
  inside `node_modules/@img/sharp-libvips-*`) and do not modify it.
- **caniuse-lite (CC-BY-4.0)** is browser-support data used while building; it asks for
  attribution, which its own package carries.
- The list above was made on a Mac; the Linux server installs the Linux build of the same
  packages (for example `@img/sharp-libvips-linux-x64`), under the same licences.
- Fonts: Figtree and DM Serif Display (from the owner's design, D-020), through `next/font`, SIL Open Font Licence 1.1.
- Brand logo files in `public/brand/` belong to Mom's Era Store.
