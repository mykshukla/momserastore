"use client";

import type { ReactNode } from "react";

/**
 * A plain GET form that sends itself when a field changes, so sorting and the availability tick
 * apply at once. The other filters ride along as hidden fields. Without JavaScript the visitor
 * uses the "Apply" button.
 */
export function AutoForm({ keep, label, className, children }: { keep: Record<string, string>; label: string; className?: string; children: ReactNode }) {
  return (
    <form aria-label={label} className={className} onChange={(e) => e.currentTarget.requestSubmit()}>
      {Object.entries(keep).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {children}
      <noscript>
        <button type="submit">Apply</button>
      </noscript>
    </form>
  );
}
