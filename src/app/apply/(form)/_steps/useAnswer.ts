"use client";

import { errorMessage } from "@/content/errors";
import { useShell } from "../_shell/ShellProvider";

/**
 * One answer on the current page: its value, a setter and its inline error
 * message ([TBC] per error code). `key` is the input key (a field id on
 * Parts A and B; "applies", "star_task"... on a category sub-step).
 */
export function useAnswer(key: string) {
  const { location, values, setValue, errors } = useShell();
  const loc = location!;
  return {
    value: values(loc)[key],
    /** `changed`: the error key of what changed, when deeper than `key` (a facts cell). */
    set: (v: unknown, changed?: string) => setValue(loc, key, v, changed),
    error: errorMessage(errors[key]),
    /** The error of a deeper key, e.g. "figures.C2.1.now". */
    errorAt: (path: string) => errorMessage(errors[path]),
  };
}
