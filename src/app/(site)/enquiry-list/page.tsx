import type { Metadata } from "next";
import { site } from "../_ui/styles";
import { EnquiryListView } from "./enquiry-list-view";

export const metadata: Metadata = { title: "Enquiry List | Mom's Era Store" };

/** SRS 4.1: an Enquiry List, not a cart. Nothing is reserved, paid or ordered here. */
export default function EnquiryListPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className={site.h1}>Enquiry List</h1>
        <p className="mt-1 text-sm text-neutral-700">Collect the products you want to ask about. You can send them all in one enquiry.</p>
      </div>
      <EnquiryListView />
    </div>
  );
}
