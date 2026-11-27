// Every permission the app knows (docs/decisions.md D-001, D-003). Roles are custom and stored in
// the database, but they can only hold keys from this list. The Owner role holds all of them.
export const PERMISSIONS = [
  "products.view",
  "products.edit",
  "products.publish",
  "categories.manage",
  "enquiries.view",
  "enquiries.view_contact",
  "enquiries.update",
  "enquiries.export",
  "content.edit",
  "settings.business",
  "settings.enquiry_rules",
  "settings.price_ranges",
  "settings.notifications",
  "settings.seo",
  "settings.security",
  "users.manage",
  "roles.manage",
  "audit.view",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const OWNER_ROLE_NAME = "Owner";

/** Starting permissions for the seeded roles. The owner can change them later in Administrator › Rights. */
export const SEEDED_ROLE_PERMISSIONS: Record<string, readonly Permission[]> = {
  Manager: PERMISSIONS.filter((p) => !p.startsWith("users.") && !p.startsWith("roles.") && !p.startsWith("settings.")),
  "Catalogue staff": ["products.view", "products.edit", "categories.manage"],
  "Enquiry staff": ["products.view", "enquiries.view", "enquiries.view_contact", "enquiries.update"],
};
