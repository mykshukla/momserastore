// The only place that ties auth to Next.js request APIs (cookies, headers, redirect).
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { can } from "./access";
import { clientIpFrom } from "./client-ip";
import type { Permission } from "./permissions";
import { getSessionUser, SESSION_COOKIE, type AdminActor } from "./session";

export async function getCurrentAdmin(): Promise<AdminActor | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? getSessionUser(db, token) : null;
}

/** Every admin page and server action starts with this (CLAUDE.md rule 9). */
export async function requireAdmin(permission?: Permission): Promise<AdminActor> {
  const actor = await getCurrentAdmin();
  if (!actor) redirect("/admin/login");
  if (actor.mustChangePassword) redirect("/admin/change-password");
  if (permission && !can(actor, permission)) redirect("/admin/no-access");
  return actor;
}

export async function setSessionCookie(token: string, hours: number) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: hours * 60 * 60,
  });
}

export async function readSessionToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

// shortcut: trusts X-Forwarded-For as set by our own reverse proxy; S3.3 deployment must make sure
// the proxy overwrites it, otherwise per-IP login limits can be dodged (per-username limits still hold).
/** See client-ip.ts: only the header the hosting proxy sets is trusted. */
export async function clientIp() {
  const h = await headers();
  return clientIpFrom((name) => h.get(name));
}
