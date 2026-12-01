import type { Metadata } from "next";
import { connection } from "next/server";
import { EnquiryListView } from "./enquiry-list-view";
import * as data from "../_data";
import { pageMeta } from "../_ui/meta";

export const metadata: Metadata = pageMeta({ title: "Enquiry List", description: "Your list of products to ask Mom's Era Store about. Not a cart or an order.", path: "/enquiry-list", noindex: true });

/** SRS 4.1: an Enquiry List, not a cart. Nothing is reserved, paid or ordered here. */
export const instant = false;

export default async function EnquiryListPage() {
  await connection(); // settings are read on each request
  const { whatsapp } = await data.business();
  return <EnquiryListView storeWhatsapp={whatsapp} />;
}
