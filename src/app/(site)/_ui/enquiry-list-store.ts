"use client";

import { useSyncExternalStore } from "react";

// The Enquiry List lives in the visitor's browser (no login, SRS 4.1). It holds only product id,
// variant id and quantity: prices are always fetched fresh from the server.

export type ListItem = { productId: number; variantId: number | null; quantity: number };

const KEY = "me-enquiry-list";
const listeners = new Set<() => void>();
let cache: ListItem[] | null = null;

const isItem = (x: unknown): x is ListItem => {
  const i = x as ListItem;
  return (
    Number.isInteger(i?.productId) &&
    (i.variantId === null || Number.isInteger(i.variantId)) &&
    Number.isInteger(i.quantity) &&
    i.quantity >= 1
  );
};

function read(): ListItem[] {
  if (cache) return cache;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(parsed) ? parsed.filter(isItem) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(items: ListItem[]) {
  cache = items;
  localStorage.setItem(KEY, JSON.stringify(items));
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null; // changed in another tab
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const same = (a: ListItem, productId: number, variantId: number | null) => a.productId === productId && a.variantId === variantId;

export const enquiryList = {
  /** Adds the product, or sets the new quantity if it is already in the list. */
  put(item: ListItem) {
    const rest = read().filter((i) => !same(i, item.productId, item.variantId));
    write([...rest, item]);
  },
  setQuantity(productId: number, variantId: number | null, quantity: number) {
    write(read().map((i) => (same(i, productId, variantId) ? { ...i, quantity } : i)));
  },
  remove(productId: number, variantId: number | null) {
    write(read().filter((i) => !same(i, productId, variantId)));
  },
  clear() {
    write([]);
  },
};

/** The list, or null before the browser's copy has been read (server render and first paint). */
export function useEnquiryList(): ListItem[] | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
