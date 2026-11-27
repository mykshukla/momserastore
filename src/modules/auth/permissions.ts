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

/** How permissions are shown on the Roles and Rights screens. Every permission appears exactly once. */
export const PERMISSION_GROUPS: { title: string; items: [Permission, string][] }[] = [
  {
    title: "Catalogue",
    items: [
      ["products.view", "View products and categories"],
      ["products.edit", "Create and edit products"],
      ["products.publish", "Publish or deactivate products"],
      ["categories.manage", "Manage categories"],
    ],
  },
  {
    title: "Enquiries",
    items: [
      ["enquiries.view", "View enquiries"],
      ["enquiries.view_contact", "See full mobile number and email"],
      ["enquiries.update", "Change status and add remarks"],
      ["enquiries.export", "Export enquiries to CSV"],
    ],
  },
  { title: "Content", items: [["content.edit", "Edit home, About, Contact and policy pages"]] },
  {
    title: "Settings",
    items: [
      ["settings.business", "Business details"],
      ["settings.enquiry_rules", "Enquiry rules (MOV and more)"],
      ["settings.price_ranges", "Price ranges"],
      ["settings.notifications", "Notifications"],
      ["settings.seo", "SEO and social"],
      ["settings.security", "Security"],
    ],
  },
  {
    title: "Administrator",
    items: [
      ["users.manage", "Manage users"],
      ["roles.manage", "Manage roles and rights"],
      ["audit.view", "View activity log and login history"],
    ],
  },
];

/** Starting permissions for the seeded roles. The owner can change them later in Administrator › Rights. */
export const SEEDED_ROLE_PERMISSIONS: Record<string, readonly Permission[]> = {
  Manager: PERMISSIONS.filter((p) => !p.startsWith("users.") && !p.startsWith("roles.") && !p.startsWith("settings.")),
  "Catalogue staff": ["products.view", "products.edit", "categories.manage"],
  "Enquiry staff": ["products.view", "enquiries.view", "enquiries.view_contact", "enquiries.update"],
};
