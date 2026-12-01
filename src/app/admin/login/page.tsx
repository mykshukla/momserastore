import type { Metadata } from "next";
import Image from "next/image";
import { loginAction } from "../actions";
import { ActionForm } from "../_ui/action-form";
import { ui } from "../_ui/styles";

export const metadata: Metadata = { title: { absolute: "Admin login · Mom's Era Store" }, robots: { index: false } };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-brand-blush px-4 py-12">
      <div className={`${ui.card} w-full max-w-sm`}>
        <Image src="/brand/momscare-logo.png" alt="Mom's Era Store" width={1254} height={1254} className="mx-auto h-auto w-40" preload />
        <h1 className={`${ui.h1} mt-6 text-center`}>Admin login</h1>
        <ActionForm action={loginAction} submitLabel="Log in" className="mt-6 space-y-4">
          <div>
            <label htmlFor="username" className={ui.label}>
              Username
            </label>
            <input id="username" name="username" autoComplete="username" required className={ui.input} />
          </div>
          <div>
            <label htmlFor="password" className={ui.label}>
              Password
            </label>
            <input id="password" name="password" type="password" autoComplete="current-password" required className={ui.input} />
          </div>
        </ActionForm>
      </div>
    </main>
  );
}
