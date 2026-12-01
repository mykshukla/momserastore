import { permanentRedirect } from "next/navigation";

// The enquiry form now sits beside the Enquiry List, as in the owner's design (D-020).
// Old links to /enquiry still work.
export default function EnquiryPage() {
  permanentRedirect("/enquiry-list");
}
