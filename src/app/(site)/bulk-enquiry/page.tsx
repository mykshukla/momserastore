import type { Metadata } from "next";
import { pageMeta } from "../_ui/meta";
import { site } from "../_ui/styles";
import { BulkEnquiryForm } from "./bulk-form";

export const metadata: Metadata = pageMeta({
  title: "Bulk and return-gift enquiry",
  description: "Buying for a party, school or office? Tell Mom's Era Store what you need and how many.",
  path: "/bulk-enquiry",
});

/** SRS 4.5: a separate form for bulk and return-gift needs. It creates an enquiry only. */
export default function BulkEnquiryPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className={site.h1}>Bulk and return-gift enquiry</h1>
        <p className="mt-1 max-w-prose text-sm text-neutral-700">
          Planning a party, event or school order? Tell us what you need and we will get back to you. The minimum order value is
          discussed with you directly.
        </p>
      </div>
      <BulkEnquiryForm />
    </div>
  );
}
