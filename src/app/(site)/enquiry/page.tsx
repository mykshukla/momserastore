import type { Metadata } from "next";
import { connection } from "next/server";
import { site } from "../_ui/styles";
import { EnquiryForm } from "./enquiry-form";
import { db } from "@/db";
import { getBusinessDetails } from "@/modules/settings/notifications";

export const instant = false;
export const metadata: Metadata = { title: "Send enquiry | Mom's Era Store" };

export default async function EnquiryPage() {
  await connection(); // settings are read on each request
  const { whatsapp } = await getBusinessDetails(db);
  return (
    <div className="space-y-5">
      <h1 className={site.h1}>Send your enquiry</h1>
      <EnquiryForm storeWhatsapp={whatsapp} />
    </div>
  );
}
