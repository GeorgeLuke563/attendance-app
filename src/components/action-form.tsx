"use client";

import { createContext, startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";

/** Lets SubmitButton show a pending state for forms submitted through ActionForm. */
export const ActionPendingContext = createContext(false);

export type FormState = { error?: string; ok?: string } | null;

/** A form wired to a server action that shows its error or success message. */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (resetOnSuccess && state?.ok) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form
      ref={ref}
      className={className}
      // Submit manually: React's built-in form action resets every field after
      // submitting, which would wipe the user's input when there is an error.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(data));
      }}
    >
      <ActionPendingContext value={pending}>{children}</ActionPendingContext>
      {state?.error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="mt-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
          {state.ok}
        </p>
      )}
    </form>
  );
}
