import Image from "next/image";
import { logoutAction } from "../actions";
import { can } from "@/modules/auth/access";
import type { Permission } from "@/modules/auth/permissions";
import type { AdminActor } from "@/modules/auth/session";
import { ActionForm } from "./action-form";
import { NavLink } from "./nav-link";
import { ui } from "./styles";

type Item = { href: string; label: string; permission: Permission };

const ENQUIRIES: Item[] = [{ href: "/admin/enquiries", label: "All enquiries", permission: "enquiries.view" }];

const CATALOGUE: Item[] = [
  { href: "/admin/catalogue/products", label: "Products", permission: "products.view" },
  { href: "/admin/catalogue/categories", label: "Categories", permission: "categories.manage" },
];

const CONTENT: Item[] = [
  { href: "/admin/content/home", label: "Home page", permission: "content.edit" },
  { href: "/admin/content/pages", label: "Pages", permission: "content.edit" },
];

// D-003. Items appear here as their pages are built; a hidden item is still refused by the server.
const ADMINISTRATOR: Item[] = [
  { href: "/admin/administrator/users", label: "Users", permission: "users.manage" },
  { href: "/admin/administrator/roles", label: "Roles", permission: "roles.manage" },
  { href: "/admin/administrator/rights", label: "Rights", permission: "roles.manage" },
  { href: "/admin/administrator/activity-log", label: "Activity log", permission: "audit.view" },
  { href: "/admin/administrator/login-history", label: "Login history", permission: "audit.view" },
];
const SETTINGS: Item[] = [
  { href: "/admin/settings/business", label: "Business details", permission: "settings.business" },
  { href: "/admin/settings/enquiry-rules", label: "Enquiry rules", permission: "settings.enquiry_rules" },
  { href: "/admin/settings/notifications", label: "Notifications", permission: "settings.notifications" },
  { href: "/admin/settings/price-ranges", label: "Price ranges", permission: "settings.price_ranges" },
  { href: "/admin/settings/seo", label: "SEO and social", permission: "settings.seo" },
  { href: "/admin/settings/security", label: "Security", permission: "settings.security" },
];

function Group({ title, items, actor }: { title: string; items: Item[]; actor: AdminActor }) {
  const visible = items.filter((i) => can(actor, i.permission));
  if (visible.length === 0) return null;
  return (
    <details open className="mt-2">
      <summary className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium text-white ${ui.focus}`}>{title}</summary>
      <ul className="mt-1 space-y-0.5">
        {visible.map((i) => (
          <li key={i.href}>
            <NavLink href={i.href} sub>
              {i.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function Sidebar({ actor }: { actor: AdminActor }) {
  return (
    <nav aria-label="Admin" className="flex flex-col bg-[#2a1840] p-3 md:min-h-screen md:w-60">
      <div className="mx-auto mb-3 w-28 rounded-md bg-white p-1">
        <Image src="/brand/momscare-logo.png" alt="Mom's Era Store" width={1254} height={1254} className="h-auto w-full" />
      </div>
      <ul>
        <li>
          <NavLink href="/admin">Dashboard</NavLink>
        </li>
      </ul>
      <Group title="Enquiries" items={ENQUIRIES} actor={actor} />
      <Group title="Catalogue" items={CATALOGUE} actor={actor} />
      <Group title="Content" items={CONTENT} actor={actor} />
      <Group title="Administrator" items={ADMINISTRATOR} actor={actor} />
      <Group title="Settings" items={SETTINGS} actor={actor} />
      <div className="mt-auto border-t border-white/15 pt-3 text-sm text-purple-100">
        <p className="px-3">
          {actor.displayName}
          <span className="block text-xs text-purple-200">{actor.roleName}</span>
        </p>
        <ActionForm action={logoutAction} submitLabel="Log out" variant="plain" className="mt-2 px-3" />
      </div>
    </nav>
  );
}
