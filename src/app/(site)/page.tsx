import Image from "next/image";

// Skeleton only (S1.1). The real home page with its nine SRS sections is built in S3.1.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <Image
        src="/brand/logo-1024x1024-transparent.png"
        alt="Mom's Era Store"
        width={240}
        height={240}
        preload
      />
      <p className="text-lg text-brand-deep-purple">The Era of Care.</p>
    </main>
  );
}
