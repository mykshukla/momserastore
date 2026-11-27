import Link from "next/link";
import { site } from "./_ui/styles";

// Placeholder (S1.5). The real home page with its nine SRS sections, all editable, is built in S3.1.
export default function Home() {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <h1 className={site.h1}>The Era of Care.</h1>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/products" className={site.button}>
          Browse all products
        </Link>
        <Link href="/shop-by-price" className={site.button}>
          Shop by price
        </Link>
      </div>
    </div>
  );
}
