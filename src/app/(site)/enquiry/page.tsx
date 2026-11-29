import type { Metadata } from "next";
import { connection } from "next/server";
import { site } from "../_ui/styles";
import { EnquiryForm } from "./enquiry-form";
import * as data from "../_data";
import { pageMeta } from "../_ui/meta";

export const instant = false;
export const metadata: Metadata = pageMeta({ title: "Send enquiry", description: "Your list of products to ask Mom's Era Store about. Not a cart or an order.", path: "/enquiry", noindex: true });

export default async function EnquiryPage() {
  await connection(); // settings are read on each request
  const { whatsapp } = await data.business();
  return (
    <div className="space-y-5">
      <h1 className={site.h1}>Send your enquiry</h1>
      <EnquiryForm storeWhatsapp={whatsapp} />
    </div>
  );
}
