import Image from "next/image";
import type { ReactNode } from "react";
import { ui } from "./styles";

/** The logo card used by the login, forgot password and reset password pages. */
export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center bg-brand-blush px-4 py-12">
      <div className={`${ui.card} w-full max-w-sm`}>
        <Image src="/brand/momscare-logo.png" alt="Mom's Era Store" width={1254} height={1254} className="mx-auto h-auto w-32" preload />
        <h1 className={`${ui.h1} mt-6 text-center`}>{title}</h1>
        {children}
      </div>
    </main>
  );
}
