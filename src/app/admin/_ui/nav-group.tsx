"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ui } from "./styles";

/** A sidebar menu. Closed by default; the one holding the current page opens itself (D-021). */
export function NavGroup({ title, hrefs, children }: { title: string; hrefs: string[]; children: ReactNode }) {
  const path = usePathname();
  const current = hrefs.some((h) => path.startsWith(h));
  return (
    // keyed on `current` so moving into another menu opens it, while a menu opened by hand stays open
    <details key={String(current)} open={current} className="mt-2">
      <summary className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium text-white hover:bg-white/10 ${ui.focus}`}>{title}</summary>
      {children}
    </details>
  );
}
