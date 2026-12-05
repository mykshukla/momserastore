"use client";

import { useState, type InputHTMLAttributes } from "react";
import { ui } from "./styles";

/** A password field with an eye button that shows or hides what was typed. */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className">) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative mt-1">
      <input {...props} type={shown ? "text" : "password"} className={`${ui.input.replace("mt-1 ", "")} pr-11`} />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        aria-controls={props.id}
        className={`${ui.focus} absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-neutral-600 hover:text-brand-deep-purple`}
      >
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          {shown && <path d="M3 3l18 18" />}
        </svg>
      </button>
    </div>
  );
}
