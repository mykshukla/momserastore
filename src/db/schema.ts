import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

// All timestamps are timestamptz, stored in UTC (SRS 8).
const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

// Money: numeric(12,2), read and written as strings so JavaScript never does float arithmetic.
// 12,2 is technical capacity (up to 9,999,999,999.99), not a business ceiling (SRS 2.3).
const money = (name: string) => numeric(name, { precision: 12, scale: 2 });

// jsonb that is not parsed twice: postgres.js already parses jsonb, and Drizzle's own jsonb()
// would JSON.parse string values again ("199.00" came back as the number 199).
const jsonb = customType<{ data: unknown; driverData: unknown }>({
  dataType: () => "jsonb",
  toDriver: (value) => JSON.stringify(value),
});

const id = () => integer("id").primaryKey().generatedAlwaysAsIdentity();

export const activeStatus = pgEnum("active_status", ["active", "inactive"]);
export const productStatus = pgEnum("product_status", ["draft", "published", "inactive"]);
export const availabilityStatus = pgEnum("availability_status", ["available", "out_of_stock", "enquire"]);
export const enquiryType = pgEnum("enquiry_type", ["list", "bulk"]);
// New-enquiry alert (D-013): failed and not_configured are shown in the admin panel.
export const notificationStatus = pgEnum("notification_status", ["pending", "sent", "failed", "not_configured"]);
export const enquiryStatus = pgEnum("enquiry_status", [
  "new",
  "contacted",
  "discussion_in_progress",
  "converted",
  "not_interested",
  "closed",
]);

// ---------- Catalogue (SRS 3, 8) ----------

export const category = pgTable(
  "category",
  {
    id: id(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    parentId: integer("parent_id").references((): AnyPgColumn => category.id, { onDelete: "restrict" }),
    description: text("description"),
    imagePath: text("image_path"),
    imageAlt: text("image_alt"),
    displayOrder: integer("display_order").notNull().default(0),
    status: activeStatus("status").notNull().default("active"),
    ...timestamps,
  },
  (t) => [index("category_parent_idx").on(t.parentId), index("category_status_order_idx").on(t.status, t.displayOrder)],
);

export const product = pgTable(
  "product",
  {
    id: id(),
    sku: text("sku").unique(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description"),
    specifications: text("specifications"), // one "Label: value" per line, shown as a table
    sellingPrice: money("selling_price").notNull(),
    mrp: money("mrp"),
    minimumQuantity: integer("minimum_quantity").notNull().default(1),
    categoryId: integer("category_id")
      .notNull()
      .references(() => category.id, { onDelete: "restrict" }),
    availabilityStatus: availabilityStatus("availability_status").notNull().default("available"),
    productStatus: productStatus("product_status").notNull().default("draft"),
    isFeatured: boolean("is_featured").notNull().default(false),
    isNew: boolean("is_new").notNull().default(false),
    displayOrder: integer("display_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    // Only lower bounds: there is no upper price limit anywhere (CLAUDE.md rule 3).
    // D-007: at least ₹1, and MRP (when given) never below the selling price.
    check("product_selling_price_min_one", sql`${t.sellingPrice} >= 1`),
    check("product_mrp_not_below_price", sql`${t.mrp} is null or ${t.mrp} >= ${t.sellingPrice}`),
    check("product_minimum_quantity_positive", sql`${t.minimumQuantity} >= 1`),
    // Filters from SRS 3.4: category, price, featured / new, availability; public lists show published only.
    index("product_status_category_idx").on(t.productStatus, t.categoryId),
    index("product_status_price_idx").on(t.productStatus, t.sellingPrice),
    index("product_status_availability_idx").on(t.productStatus, t.availabilityStatus),
    index("product_featured_idx").on(t.productStatus).where(sql`${t.isFeatured}`),
    index("product_new_idx").on(t.productStatus).where(sql`${t.isNew}`),
  ],
);

export const productImage = pgTable(
  "product_image",
  {
    id: id(),
    productId: integer("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    imagePath: text("image_path").notNull(),
    altText: text("alt_text").notNull(),
    displayOrder: integer("display_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("product_image_product_idx").on(t.productId, t.displayOrder)],
);

export const productVariant = pgTable(
  "product_variant",
  {
    id: id(),
    productId: integer("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    variantName: text("variant_name").notNull(),
    variantValue: text("variant_value").notNull(),
    additionalPrice: money("additional_price"),
    displayOrder: integer("display_order").notNull().default(0),
    status: activeStatus("status").notNull().default("active"),
    ...timestamps,
  },
  (t) => [
    check("product_variant_additional_price_non_negative", sql`${t.additionalPrice} is null or ${t.additionalPrice} >= 0`),
    index("product_variant_product_idx").on(t.productId),
  ],
);

export const priceRange = pgTable(
  "price_range",
  {
    id: id(),
    label: text("label").notNull(),
    tagline: text("tagline"), // short line above the range on the home page, e.g. "Little treats"
    minPrice: money("min_price").notNull(),
    maxPrice: money("max_price"), // null = no upper limit
    displayOrder: integer("display_order").notNull().default(0),
    status: activeStatus("status").notNull().default("active"),
    ...timestamps,
  },
  (t) => [
    check("price_range_min_non_negative", sql`${t.minPrice} >= 0`),
    check("price_range_max_not_below_min", sql`${t.maxPrice} is null or ${t.maxPrice} >= ${t.minPrice}`),
  ],
);

// ---------- Settings (SRS 6.4) ----------

// One row per setting. Values are JSON; money values are stored as strings like "199.00".
export const businessSetting = pgTable("business_setting", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
  updatedBy: integer("updated_by").references(() => adminUser.id, { onDelete: "set null" }),
});

// ---------- Admin users, roles, sessions, activity (SRS 8, D-001) ----------

export const role = pgTable("role", {
  id: id(),
  name: text("name").notNull().unique(),
  description: text("description"),
  isSystem: boolean("is_system").notNull().default(false), // the Owner role: every permission, not editable
  ...timestamps,
});

export const rolePermission = pgTable(
  "role_permission",
  {
    roleId: integer("role_id")
      .notNull()
      .references(() => role.id, { onDelete: "cascade" }),
    permission: text("permission").notNull(), // a key from src/modules/auth/permissions.ts
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permission] })],
);

export const adminUser = pgTable(
  "admin_user",
  {
    id: id(),
    username: text("username").notNull().unique(),
    displayName: text("display_name").notNull(),
    passwordHash: text("password_hash").notNull(), // Argon2 hash, never the password
    roleId: integer("role_id")
      .notNull()
      .references(() => role.id, { onDelete: "restrict" }), // a role in use cannot be deleted
    status: activeStatus("status").notNull().default("active"),
    mustChangePassword: boolean("must_change_password").notNull().default(true),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    // D-021: contact and location details, all optional. Email is needed for "Forgot password".
    mobile: text("mobile"), // +91XXXXXXXXXX
    email: text("email"), // lower-cased
    address: text("address"),
    city: text("city"),
    state: text("state"),
    pincode: text("pincode"),
    ...timestamps,
  },
  (t) => [index("admin_user_role_idx").on(t.roleId), uniqueIndex("admin_user_email_idx").on(t.email)],
);

// D-021: "Forgot password" links. Only the SHA-256 of the token is stored; one use, 30 minutes.
export const passwordReset = pgTable(
  "password_reset",
  {
    id: text("id").primaryKey(), // SHA-256 of the emailed token
    adminUserId: integer("admin_user_id")
      .notNull()
      .references(() => adminUser.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("password_reset_user_idx").on(t.adminUserId)],
);

export const adminSession = pgTable(
  "admin_session",
  {
    // SHA-256 of the cookie token; the token itself is never stored.
    id: text("id").primaryKey(),
    adminUserId: integer("admin_user_id")
      .notNull()
      .references(() => adminUser.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("admin_session_user_idx").on(t.adminUserId)],
);

// Every admin login attempt (D-003 Login history); also the source for login rate limiting.
// Never holds a password.
export const loginAttempt = pgTable(
  "login_attempt",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    username: text("username").notNull(), // as typed, lower-cased, max 100 chars
    adminUserId: integer("admin_user_id").references(() => adminUser.id, { onDelete: "set null" }),
    success: boolean("success").notNull(),
    ip: text("ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("login_attempt_username_idx").on(t.username, t.createdAt),
    index("login_attempt_ip_idx").on(t.ip, t.createdAt),
    index("login_attempt_created_idx").on(t.createdAt),
  ],
);

// Append-only: a trigger in the migration blocks UPDATE and DELETE.
export const auditLog = pgTable(
  "audit_log",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    // restrict: users are deactivated, never deleted, and log rows can't be rewritten anyway.
    actorAdminId: integer("actor_admin_id").references(() => adminUser.id, { onDelete: "restrict" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_log_created_idx").on(t.createdAt),
    index("audit_log_entity_idx").on(t.entityType, t.entityId),
    index("audit_log_actor_idx").on(t.actorAdminId),
  ],
);

// ---------- Enquiries (SRS 4, 8) ----------

export const enquiry = pgTable(
  "enquiry",
  {
    id: id(),
    enquiryNumber: text("enquiry_number").notNull().unique(), // public reference; format decided in S2.2
    type: enquiryType("type").notNull(),
    customerName: text("customer_name").notNull(),
    mobileE164: text("mobile_e164").notNull(),
    email: text("email"),
    message: text("message"),
    city: text("city"), // addition (D-020): helps the store quote delivery
    occasion: text("occasion"), // addition (D-020): bulk enquiries only
    indicativeTotal: money("indicative_total"), // null for bulk enquiries (no list)
    status: enquiryStatus("status").notNull().default("new"),
    marketingConsent: boolean("marketing_consent").notNull().default(false), // addition: WhatsApp offers tick
    // Bulk / return-gift fields (SRS 4.5)
    bulkProductOrCategory: text("bulk_product_or_category"),
    bulkQuantity: integer("bulk_quantity"),
    eventDate: date("event_date"),
    budgetPerGift: money("budget_per_gift"),
    notificationStatus: notificationStatus("notification_status").notNull().default("pending"),
    notificationError: text("notification_error"), // technical reason only, never customer data
    ...timestamps,
  },
  (t) => [
    check("enquiry_indicative_total_non_negative", sql`${t.indicativeTotal} is null or ${t.indicativeTotal} >= 0`),
    check("enquiry_bulk_quantity_positive", sql`${t.bulkQuantity} is null or ${t.bulkQuantity} >= 1`),
    index("enquiry_mobile_idx").on(t.mobileE164),
    index("enquiry_status_created_idx").on(t.status, t.createdAt),
    index("enquiry_created_idx").on(t.createdAt),
    index("enquiry_notification_idx").on(t.notificationStatus),
  ],
);

export const enquiryItem = pgTable(
  "enquiry_item",
  {
    id: id(),
    enquiryId: integer("enquiry_id")
      .notNull()
      .references(() => enquiry.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "restrict" }),
    productNameSnapshot: text("product_name_snapshot").notNull(),
    // D-011: the chosen option; the label and price stay as they were even if the option changes.
    variantId: integer("variant_id").references(() => productVariant.id, { onDelete: "set null" }),
    variantLabelSnapshot: text("variant_label_snapshot"),
    unitPriceSnapshot: money("unit_price_snapshot").notNull(),
    quantity: integer("quantity").notNull(),
    lineTotal: money("line_total").notNull(),
  },
  (t) => [
    check("enquiry_item_quantity_positive", sql`${t.quantity} >= 1`),
    index("enquiry_item_enquiry_idx").on(t.enquiryId),
  ],
);

// One row per year: the last enquiry number used (ME-2026-00001, D-013). Updated atomically.
export const enquiryCounter = pgTable("enquiry_counter", {
  year: integer("year").primaryKey(),
  lastNumber: integer("last_number").notNull(),
});

// Public form submissions per hashed IP address, for rate limiting. No personal data.
export const rateLimitEvent = pgTable(
  "rate_limit_event",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    bucket: text("bucket").notNull(),
    keyHash: text("key_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("rate_limit_event_lookup_idx").on(t.bucket, t.keyHash, t.createdAt)],
);

export const enquiryRemark = pgTable(
  "enquiry_remark",
  {
    id: id(),
    enquiryId: integer("enquiry_id")
      .notNull()
      .references(() => enquiry.id, { onDelete: "cascade" }),
    adminUserId: integer("admin_user_id")
      .notNull()
      .references(() => adminUser.id, { onDelete: "restrict" }),
    remark: text("remark").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("enquiry_remark_enquiry_idx").on(t.enquiryId)],
);
