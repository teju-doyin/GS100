"use client";

import { errorMessage, type ErrorContext } from "@/content/errors";
import { useShell } from "../_shell/ShellProvider";

/**
 * One answer on the current page: its value, a setter and its inline error
 * message (errorMessages in form-content.json, decision 50). `key` is the
 * input key (a field id on Parts A and B; "applies", "star_task"... on a
 * category sub-step); `ctx` says what kind of field it is, for the message.
 */
export function useAnswer(key: string, ctx: ErrorContext = {}) {
  const { location, values, setValue, errors } = useShell();
  const loc = location!;
  return {
    value: values(loc)[key],
    /** `changed`: the error key of what changed, when deeper than `key` (a facts cell). */
    set: (v: unknown, changed?: string) => setValue(loc, key, v, changed),
    error: errorMessage(errors[key], ctx),
    /** The error of a deeper key, e.g. "figures.C2.1.now". */
    errorAt: (path: string, at: ErrorContext = ctx) => errorMessage(errors[path], at),
  };
}
