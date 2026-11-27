"use client";

import { useActionState, useEffect, type ReactNode } from "react";
import type { ActionState } from "../actions";
import { ui } from "./styles";

type Props = {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  submitLabel: string;
  children?: ReactNode;
  /** Asks the user to confirm before submitting (deactivate, delete, reset). */
  confirmText?: string;
  variant?: "primary" | "secondary" | "danger" | "plain";
  className?: string;
};

/** A form for a server action that shows its error, notice or one-time temporary password. */
export function ActionForm({ action, submitLabel, children, confirmText, variant = "primary", className }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  useEffect(() => {
    if (state.redirectTo) window.location.assign(state.redirectTo); // full load, see ActionState
  }, [state.redirectTo]);
  return (
    <form
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirmText && !window.confirm(confirmText)) e.preventDefault();
      }}
    >
      {children}
      <button type="submit" disabled={pending} className={ui[variant]}>
        {pending ? "Please wait…" : submitLabel}
      </button>
      <div aria-live="polite">
        {state.error && (
          <p role="alert" className="mt-2 text-sm text-red-800">
            {state.error}
          </p>
        )}
        {state.notice && !state.error && <p className="mt-2 text-sm text-green-800">{state.notice}</p>}
        {state.temporaryPassword && (
          <div className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            <p>
              Temporary password for <strong>{state.forUser}</strong>. It is shown only once: give it to the user
              privately. They must change it when they log in.
            </p>
            <output className="mt-2 block select-all font-mono text-base tracking-wider">{state.temporaryPassword}</output>
          </div>
        )}
      </div>
    </form>
  );
}
