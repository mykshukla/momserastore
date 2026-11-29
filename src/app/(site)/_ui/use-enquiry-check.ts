"use client";

import { useEffect, useState } from "react";
import type { ListItem } from "./enquiry-list-store";
import type { EnquiryCheck } from "@/modules/enquiries/validate";

/** Asks the server to price and check the list. Prices shown are always the server's. */
export function useEnquiryCheck(items: ListItem[] | null) {
  const [check, setCheck] = useState<{ for: string; result: EnquiryCheck } | null>(null);
  const key = JSON.stringify(items);
  useEffect(() => {
    if (!items || items.length === 0) return;
    const ctrl = new AbortController();
    fetch("/api/v1/enquiry-list/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lines: items }),
      signal: ctrl.signal,
    })
      .then((r) => r.json())
      .then((body) => body.ok && setCheck({ for: key, result: body.data }))
      .catch(() => {}); // aborted or offline: keep the last result
    return () => ctrl.abort();
  }, [key, items]);
  return check?.for === key ? check.result : null;
}

