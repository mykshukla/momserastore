import { OWNER_ROLE_NAME, SEEDED_ROLE_PERMISSIONS } from "@/modules/auth/permissions";
import type { DbOrTx } from "./index";
import { businessSetting, category, priceRange, role, rolePermission } from "./schema";

// Starting data only. Every value here can be changed later in the admin panel;
// running the seed again never overwrites what the owner changed.

export const SETTINGS: Record<string, unknown> = {
  "mov.amount": "199.00", // the only place 199 appears in the code (CLAUDE.md rule 1)
  "mov.enabled": true,
  "enquiry.blocked_availability": ["out_of_stock"], // D-011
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
