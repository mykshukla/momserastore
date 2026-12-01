import { OWNER_ROLE_NAME, SEEDED_ROLE_PERMISSIONS } from "@/modules/auth/permissions";
import type { DbOrTx } from "./index";
import { businessSetting, category, priceRange, role, rolePermission } from "./schema";

// Starting data only. Every value here can be changed later in the admin panel;
// running the seed again never overwrites what the owner changed.

export const SETTINGS: Record<string, unknown> = {
  "mov.amount": "199.00", // the only place 199 appears in the code (CLAUDE.md rule 1)
  "mov.enabled": true,
  "enquiry.blocked_availability": ["out_of_stock"], // D-011
  // Settings › Security (D-006, D-016)
  "security.session_hours": 12,
  "security.max_failed_attempts": 5,
  "security.lockout_minutes": 15,
  "security.enquiry_limit": 10,
  // Settings › SEO and social: the default description for search results and shared links.
  "seo.site_description": "Mom's Era Store: stationery, kids' products, kitchen and home essentials, gifts and return gifts. Send one enquiry for many products.",
  // Starting text for the owner to replace in admin (Content). Policy pages are placeholders on purpose.
  "content.home": {
    announcement: "Enquire online, confirm on WhatsApp. Bulk return gifts welcome",
    heroKicker: "New arrivals",
    heroHeadline: "Everyday finds for *every family*",
    heroText: "Stationery, kids' products, kitchen and home essentials, gifts and more. Collect what you like and send us one enquiry.",
    heroImage: null,
    bulkTitle: "Buying for a party, school or office?",
    bulkText: "Tell us what you need and how many. We will suggest options and share prices with you directly.",
    whyTitle: "Why Mom's Era",
    whyPoints: [
      "Many categories in one place: stationery, kids' products, kitchen, home and gifts.",
      "Small minimum quantities: most products start from one piece.",
      "A real person replies: your enquiry comes to us, and we confirm everything on WhatsApp.",
      "Bulk without the hassle: return gifts and office orders, packed for your event.",
    ],
  },
  "content.page.about": { title: "About Us", body: "Mom's Era Store is a value and variety store. The Era of Care.\n\nThe owner will add the store's story here." },
  "content.page.contact": { title: "Contact Us", body: "We are happy to help with products, quantities and delivery." },
  "content.page.privacy": { title: "Privacy Policy", body: "This page is being prepared. Please contact us if you have a question about your data." },
  "content.page.terms": { title: "Terms & Conditions", body: "This page is being prepared. Please contact us if you have a question." },
  "content.page.shipping": { title: "Shipping & Delivery", body: "This page is being prepared. Delivery is discussed with you when we confirm your enquiry." },
  "content.page.returns": { title: "Return & Cancellation", body: "This page is being prepared. Please contact us about returns or cancellations." },
};

// SRS 3.2 example categories: a starting point, not a closed list.
const CATEGORIES = [
  ["Stationery & School Supplies", "stationery-school-supplies"],
  ["Kids Products", "kids-products"],
  ["Kitchen & Home", "kitchen-home"],
  ["Gifts & Return Gifts", "gifts-return-gifts"],
  ["Daily Use & Utility", "daily-use-utility"],
  ["Accessories & More", "accessories-more"],
] as const;

// SRS 3.3 example ranges; the last has no upper limit.
const PRICE_RANGES: [label: string, min: string, max: string | null][] = [
  ["₹10–₹50", "10", "50"],
  ["₹51–₹100", "51", "100"],
  ["₹101–₹200", "101", "200"],
  ["₹201–₹500", "201", "500"],
  ["₹501+", "501", null],
];

export async function seed(db: DbOrTx) {
  await db
    .insert(businessSetting)
    .values(Object.entries(SETTINGS).map(([key, value]) => ({ key, value })))
    .onConflictDoNothing();

  await db
    .insert(category)
    .values(CATEGORIES.map(([name, slug], i) => ({ name, slug, displayOrder: i + 1 })))
    .onConflictDoNothing({ target: category.slug });

  // Price ranges have no natural key, so seed them only into an empty table.
  if ((await db.select({ id: priceRange.id }).from(priceRange).limit(1)).length === 0) {
    await db
      .insert(priceRange)
      .values(PRICE_RANGES.map(([label, minPrice, maxPrice], i) => ({ label, minPrice, maxPrice, displayOrder: i + 1 })));
  }

  await db
    .insert(role)
    .values({ name: OWNER_ROLE_NAME, description: "Full access. Cannot be edited or deleted.", isSystem: true })
    .onConflictDoNothing({ target: role.name });

  for (const [name, permissions] of Object.entries(SEEDED_ROLE_PERMISSIONS)) {
    const [created] = await db.insert(role).values({ name }).onConflictDoNothing({ target: role.name }).returning();
    // Only a newly created role gets its starting permissions; an existing one keeps the owner's choices.
    if (created) {
      await db.insert(rolePermission).values(permissions.map((permission) => ({ roleId: created.id, permission })));
    }
  }
}
