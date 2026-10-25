"use client";

import { useFormStatus } from "react-dom";
import { useContext, type ReactNode } from "react";
import { ActionPendingContext } from "./action-form";

export function SubmitButton({
  children,
  pendingText,
  className = "btn",
  name,
  value,
  confirm,
}: {
  children: ReactNode;
  pendingText?: string;
  className?: string;
  name?: string;
  value?: string;
  /** Ask the user to confirm before submitting. */
  confirm?: string;
}) {
  const status = useFormStatus();
  const actionPending = useContext(ActionPendingContext);
  const pending = status.pending || actionPending;
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      className={className}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending && pendingText ? pendingText : children}
    </button>
  );
}
