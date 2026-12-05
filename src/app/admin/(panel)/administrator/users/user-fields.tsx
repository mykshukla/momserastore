import type { ReactNode } from "react";
import { PasswordInput } from "../../../_ui/password-input";
import { ui } from "../../../_ui/styles";
import { INDIAN_STATES } from "@/modules/auth/indian-states";

type Details = { displayName: string; mobile: string | null; email: string | null; address: string | null; city: string | null; state: string | null; pincode: string | null };
type Role = { id: number; name: string };

function Field({ id, label, hint, children, wide }: { id: string; label: string; hint?: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-full" : undefined}>
      <label htmlFor={id} className={ui.label}>
        {label} {hint && <span className="font-normal text-neutral-600">({hint})</span>}
      </label>
      {children}
    </div>
  );
}

function Section({ title, children, columns = "sm:grid-cols-2" }: { title: string; children: ReactNode; columns?: string }) {
  return (
    <fieldset className="border-t border-neutral-200 pt-4 first:border-t-0 first:pt-0">
      <legend className="float-left mb-3 w-full text-sm font-semibold text-neutral-700">{title}</legend>
      <div className={`clear-both grid gap-4 ${columns}`}>{children}</div>
    </fieldset>
  );
}

const showMobile = (m: string | null) => (m ? m.replace(/^\+91/, "") : "");

/** D-021: the Add user and Edit user form fields, in three parts. */
export function UserFields({ user, roles }: { user?: Details & { username: string }; roles?: Role[] }) {
  const adding = !user;
  return (
    <div className="space-y-6">
      <Section title="Basic details">
        <Field id="displayName" label="Full name">
          <input id="displayName" name="displayName" required maxLength={100} defaultValue={user?.displayName} autoComplete="off" className={ui.input} />
        </Field>
        {adding && (
          <Field id="username" label="Username" hint="used to log in">
            <input id="username" name="username" required pattern="[A-Za-z0-9._\-]{3,50}" autoComplete="off" className={ui.input} />
          </Field>
        )}
        <Field id="mobile" label="Mobile" hint="optional">
          <input id="mobile" name="mobile" type="tel" inputMode="numeric" maxLength={14} placeholder="98765 43210" defaultValue={showMobile(user?.mobile ?? null)} className={ui.input} />
        </Field>
        <Field id="email" label="Email" hint="needed for Forgot password">
          <input id="email" name="email" type="email" maxLength={200} placeholder="name@momserastore.com" defaultValue={user?.email ?? ""} autoComplete="off" className={ui.input} />
        </Field>
        {roles && (
          <Field id="roleId" label="Role">
            <select id="roleId" name="roleId" required defaultValue="" className={ui.input}>
              <option value="" disabled>
                Choose a role
              </option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
        )}
      </Section>

      <Section title="Location" columns="sm:grid-cols-3">
        <Field id="address" label="Address" hint="optional" wide>
          <input id="address" name="address" maxLength={300} defaultValue={user?.address ?? ""} className={ui.input} />
        </Field>
        <Field id="city" label="City">
          <input id="city" name="city" maxLength={80} defaultValue={user?.city ?? ""} className={ui.input} />
        </Field>
        <Field id="state" label="State">
          <select id="state" name="state" defaultValue={user?.state ?? ""} className={ui.input}>
            <option value="">Choose a state</option>
            {INDIAN_STATES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field id="pincode" label="Pincode">
          <input id="pincode" name="pincode" inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} defaultValue={user?.pincode ?? ""} className={ui.input} />
        </Field>
      </Section>

      {adding && (
        <Section title="Password">
          <Field id="password" label="Password">
            <PasswordInput id="password" name="password" required minLength={10} autoComplete="new-password" aria-describedby="password-hint" />
          </Field>
          <Field id="confirmPassword" label="Confirm password">
            <PasswordInput id="confirmPassword" name="confirmPassword" required minLength={10} autoComplete="new-password" />
          </Field>
          <p id="password-hint" className={`${ui.hint} sm:col-span-full`}>
            At least 10 characters. Give it to the user privately; they&apos;ll choose their own when they first log in.
          </p>
        </Section>
      )}
    </div>
  );
}
