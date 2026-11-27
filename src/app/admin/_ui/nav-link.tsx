"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ui } from "./styles";

export function NavLink({ href, children, sub = false }: { href: string; children: ReactNode; sub?: boolean }) {
  const path = usePathname();
  const active = href === "/admin" ? path === href : path.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`block rounded-md py-1.5 text-sm ${sub ? "pl-9 pr-3" : "px-3"} ${
        active ? "bg-brand-deep-purple text-white" : "text-purple-100 hover:bg-white/10"
      } ${ui.focus}`}
    >
      {children}
    </Link>
  );
}
