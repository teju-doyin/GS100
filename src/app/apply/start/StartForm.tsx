"use client";

import { useActionState, useCallback, useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";
import form from "@/content/form-public.json";
import { startApplication, type StartState } from "./actions";
import { TurnstileSlot, turnstileEnabled } from "./TurnstileSlot";

/** PRD 5.7: anonymous sign-in failed or is switched off (uiText.start). */
const UNAVAILABLE = form.uiText.start.unavailable;

/**
 * Submits itself once on arrival (with JavaScript), so Start application on
 * the landing page feels like one click. Without JavaScript the button is
 * the way in: the form posts to the server action all the same.
 */
export function StartForm({ buttonLabel }: { buttonLabel: string }) {
  const [state, action, pending] = useActionState<StartState, FormData>(startApplication, { status: "idle" });
  const formRef = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);

  const submitOnce = useCallback(() => {
    if (submitted.current) return;
    submitted.current = true;
    formRef.current?.requestSubmit();
  }, []);

  useEffect(() => {
    if (!turnstileEnabled) submitOnce();
  }, [submitOnce]);

  return (
    <form ref={formRef} action={action} className="flex flex-col items-start gap-4">
      <TurnstileSlot onReady={submitOnce} />
      {state.status === "unavailable" && (
        <p role="alert" className="text-error">
          {UNAVAILABLE}
        </p>
      )}
      <Button type="submit" disabled={pending} aria-busy={pending}>
        {buttonLabel}
      </Button>
    </form>
  );
}
