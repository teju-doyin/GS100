"use client";

/**
 * The shell's state, kept for the whole application session: the layout
 * persists across step navigation, so answers stay on the page even when a
 * save fails (PRD 5.1).
 *
 * Saving: every Next, Back, side-panel jump and Save and continue later
 * queues a save. Saves run one at a time. A failed save never blocks: the
 * applicant moves on, "Not saved yet" [TBC] appears, and the save is retried
 * (2 s, 5 s, 10 s, 20 s, then every 30 s, and at once when the browser comes
 * back online). While anything is unsaved, leaving the page asks first.
 * Nothing is written to browser storage [DECIDED 2026-12-13].
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { locationKey, locationPath, nextLocation, parseLocation, prevLocation, type Location } from "@/lib/steps";
import { validateRendered, type Errors } from "@/lib/validation/rendered";
import { errorKeysToClear } from "@/lib/validation/dependents";
import { holdConfirmation } from "../../submitted/confirmation-store";
import { saveStep, submitApplication, type SaveInput } from "../actions";
import type { ShellData } from "./data";

type Values = Record<string, unknown>;

type ShellContext = ShellData & {
  location: Location | null;
  errors: Errors;
  notSaved: boolean;
  /** The draft no longer exists (48-hour clean-up, or submitted): nothing more can be saved. */
  expired: boolean;
  savedOpen: boolean;
  closeSaved: () => void;
  values: (loc: Location) => Values;
  setValue: (loc: Location, key: string, value: unknown, changed?: string) => void;
  next: () => void;
  back: () => void;
  /** Call from a side-panel link's onClick: saves the current step, then the link navigates. */
  leaveTo: (step: number) => void;
  saveLater: () => void;
  /** "Are you entering this category?" (PRD 5.2): applies at once, saved on its own. */
  setEntered: (step: number, entered: boolean) => void;
  /** Review: Submit application (PRD 5.8). */
  submit: () => void;
  /** failed: some rules failed (the alert); error: the request itself failed. */
  submitState: "idle" | "submitting" | "failed" | "error";
};

const Ctx = createContext<ShellContext | null>(null);

export function useShell(): ShellContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useShell must be used inside ShellProvider");
  return ctx;
}

const RETRY_MS = [2000, 5000, 10000, 20000, 30000];
const keyOf = locationKey;

const FOCUSABLE = "input:not([type=hidden]), select, textarea";

/**
 * PRD 5.1: scroll to and focus the first invalid field, in the order the
 * fields appear on the page. A group (fieldset) focuses its first control.
 */
function focusFirstInvalid(errors: Errors) {
  const found = Object.keys(errors)
    .map((k) => document.getElementById(k) ?? document.querySelector<HTMLElement>(`[data-field="${CSS.escape(k)}"]`))
    .filter((el): el is HTMLElement => el !== null);
  found.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  const el = found[0];
  if (!el) return;
  const target = el.matches(FOCUSABLE) ? el : el.querySelector<HTMLElement>(FOCUSABLE);
  el.scrollIntoView({ block: "center" });
  target?.focus({ preventScroll: true });
}

export function ShellProvider({ data, children }: { data: ShellData; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  // The entry switch applies at once; the server's answer follows on refresh.
  const [entryChoice, setEntryChoice] = useState<Record<number, boolean>>({});
  const notEntered = useMemo(() => {
    const out = new Set(data.notEntered);
    for (const [step, entered] of Object.entries(entryChoice)) {
      if (entered) out.delete(Number(step));
      else out.add(Number(step));
    }
    return [...out].sort((a, b) => a - b);
  }, [data.notEntered, entryChoice]);

  const location = useMemo<Location | null>(() => {
    const loc = parseLocation(pathname);
    // A category not entered asks "Where you stand" only (decisions 40, 42),
    // whatever its URL: its answers are saved, checked and shown as that sub-step's.
    return loc && notEntered.includes(loc.step) ? { step: loc.step, sub: "stand" } : loc;
  }, [pathname, notEntered]);

  const isEntered = useCallback((step: number) => !notEntered.includes(step), [notEntered]);

  // Answers on the page, by location. Kept until saved (and after).
  const store = useRef(new Map<string, Values>());
  const [, rerender] = useState(0);
  // Errors belong to the page they were found on; another page shows none.
  const [errorState, setErrorState] = useState<{ path: string; errors: Errors }>({ path: "", errors: {} });
  const errors = errorState.path === pathname ? errorState.errors : {};
  const [notSaved, setNotSaved] = useState(false);
  const [expired, setExpired] = useState(false);
  const expiredRef = useRef(false);
  const [savedOpen, setSavedOpen] = useState(false);

  // --- save queue ----------------------------------------------------------
  const queue = useRef<SaveInput[]>([]);
  const inFlight = useRef<SaveInput | null>(null);
  const attempts = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Waiting for the queue to empty; told whether everything was saved. */
  const drained = useRef<Array<(allSaved: boolean) => void>>([]);
  /** The retry timer calls the latest pump through this. */
  const pumpRef = useRef<() => Promise<void>>(async () => {});

  const pump = useCallback(async () => {
    if (inFlight.current) return;
    if (retryTimer.current) {
      clearTimeout(retryTimer.current);
      retryTimer.current = null;
    }
    let refused = false;
    while (queue.current.length) {
      const item = queue.current.shift()!;
      inFlight.current = item;
      const result = await saveStep(item).catch(() => ({ ok: false as const, retry: true }));
      inFlight.current = null;

      if (!result.ok && "reason" in result && result.reason === "no_draft") {
        // The draft is gone. Stop saving and say so. No router.refresh():
        // the layout would send the applicant to the landing page before
        // they could read why.
        expiredRef.current = true;
        queue.current = [];
        attempts.current = 0;
        setNotSaved(false);
        setExpired(true);
        drained.current.splice(0).forEach((resolve) => resolve(false));
        return;
      }

      if (!result.ok && result.retry) {
        // Put it back unless a newer save for the same place is already queued.
        const k = keyOf(item);
        if (!queue.current.some((q) => keyOf(q) === k)) queue.current.unshift(item);
        setNotSaved(true);
        const delay = RETRY_MS[Math.min(attempts.current, RETRY_MS.length - 1)];
        attempts.current++;
        retryTimer.current = setTimeout(() => void pumpRef.current(), delay);
        return;
      }
      // ok, or refused for good (e.g. the draft no longer exists): retrying
      // the same request cannot help, so the notice stays.
      if (!result.ok) refused = true;
    }
    attempts.current = 0;
    setNotSaved(refused);
    drained.current.splice(0).forEach((resolve) => resolve(!refused));
    router.refresh(); // statuses and percent from the server
  }, [router]);

  useEffect(() => {
    pumpRef.current = pump;
  }, [pump]);

  const enqueue = useCallback(
    (input: SaveInput) => {
      if (expiredRef.current) return; // nothing left to save into
      const k = keyOf(input);
      queue.current = [...queue.current.filter((q) => keyOf(q) !== k), input];
      void pump();
    },
    [pump],
  );

  const whenSaved = useCallback(
    () =>
      new Promise<boolean>((resolve) => {
        if (!queue.current.length && !inFlight.current) resolve(true);
        else drained.current.push(resolve);
      }),
    [],
  );

  useEffect(() => {
    const online = () => void pump();
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (queue.current.length || inFlight.current) e.preventDefault();
    };
    window.addEventListener("online", online);
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("beforeunload", beforeUnload);
      if (retryTimer.current) clearTimeout(retryTimer.current);
    };
  }, [pump]);

  // --- answers -------------------------------------------------------------
  // What is typed on this visit wins; otherwise what the draft has saved.
  const saved = data.saved;
  const values = useCallback(
    (loc: Location) => store.current.get(keyOf(loc)) ?? saved[keyOf(loc)] ?? {},
    [saved],
  );
  /**
   * Store an answer. `changed` is the error key of what changed when it is
   * deeper than `key` (a facts cell: key "figures", changed
   * "figures.C2.1.now"). Clears that error and the errors of fields whose
   * rules depend on it (errorKeysToClear). New errors only ever appear
   * after Next (PRD 5.3), so this never adds one.
   */
  const setValue = useCallback(
    (loc: Location, key: string, value: unknown, changed: string = key) => {
      store.current.set(keyOf(loc), { ...values(loc), [key]: value });
      const clear = errorKeysToClear(loc, changed);
      setErrorState((s) => {
        if (s.path !== pathname || !clear.some((k) => k in s.errors)) return s;
        const rest = { ...s.errors };
        for (const k of clear) delete rest[k];
        return { path: s.path, errors: rest };
      });
      rerender((n) => n + 1);
    },
    [values, pathname],
  );

  // New page: move focus to its heading for screen readers. Next keeps the
  // previous page mounted but hidden, and the new one can show a frame
  // later, so wait (briefly) for a visible heading.
  // On desktop only the main area scrolls (decision 37), so it starts each
  // page at the top itself; on mobile the window scrolls and Next handles it.
  useEffect(() => {
    document.getElementById("main-content")?.scrollTo({ top: 0 });
    let frame = 0;
    const until = performance.now() + 2000;
    const tryFocus = () => {
      const h1 = [...document.querySelectorAll<HTMLElement>("main h1")].find((h) => h.offsetParent !== null);
      if (h1) h1.focus();
      else if (performance.now() < until) frame = requestAnimationFrame(tryFocus);
    };
    tryFocus();
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  // --- actions -------------------------------------------------------------
  const save = useCallback(
    (loc: Location, intent: SaveInput["intent"], to: number) =>
      enqueue({ step: loc.step, sub: loc.sub, values: values(loc), intent, to }),
    [enqueue, values],
  );

  const next = useCallback(() => {
    if (!location) return;
    const found = validateRendered(location, values(location));
    if (Object.keys(found).length) {
      setErrorState({ path: pathname, errors: found });
      save(location, "next", location.step); // records Needs attention; stays here
      requestAnimationFrame(() => focusFirstInvalid(found));
      return;
    }
    const to = nextLocation(location, isEntered);
    save(location, "next", to?.step ?? location.step);
    if (to) router.push(locationPath(to));
  }, [location, values, save, isEntered, router, pathname]);

  const back = useCallback(() => {
    if (!location) return;
    const to = prevLocation(location, isEntered);
    save(location, "back", to?.step ?? location.step);
    router.push(to ? locationPath(to) : "/apply");
  }, [location, save, isEntered, router]);

  const leaveTo = useCallback(
    (step: number) => {
      if (location) save(location, "jump", step);
    },
    [location, save],
  );

  const saveLater = useCallback(() => {
    if (!location) return;
    save(location, "later", location.step);
    // The come-back message only once the save has really happened. While it
    // is retrying, "Not saved yet" shows instead.
    void whenSaved().then((allSaved) => allSaved && setSavedOpen(true));
  }, [location, save, whenSaved]);

  const setEntered = useCallback(
    (step: number, entered: boolean) => {
      const loc = { step, sub: null };
      setEntryChoice((c) => ({ ...c, [step]: entered }));
      setValue(loc, "entered", entered);
      enqueue({ step, sub: null, values: { entered }, intent: "entry", to: step });
    },
    [setValue, enqueue],
  );

  // --- submit (PRD 5.8) ------------------------------------------------------
  // Like errors, the outcome belongs to the visit it happened on: after
  // Edit and back, Review starts without the alert.
  // A new token on every page change, so returning to Review is a new visit.
  const visit = useMemo(() => ({ pathname }), [pathname]);
  const [submitOutcome, setSubmitOutcome] = useState<{ visit: object | null; state: ShellContext["submitState"] }>({ visit: null, state: "idle" });
  const submitState = submitOutcome.visit === visit ? submitOutcome.state : "idle";
  const setSubmitState = useCallback((state: ShellContext["submitState"]) => setSubmitOutcome({ visit, state }), [visit]);
  const submitting = useRef(false);
  const submit = useCallback(async () => {
    if (submitting.current) return;
    submitting.current = true;
    setSubmitState("submitting");
    try {
      // Every answer must be saved first: the server submits what it has.
      if (!(await whenSaved())) {
        setSubmitState("error");
        return;
      }
      const result = await submitApplication().catch(() => ({ ok: false as const, reason: "error" as const }));
      if (result.ok) {
        // Submitted and detached: nothing more is saved, and the shell must
        // not refresh (it would find no draft). The confirmation page gets
        // the response in memory only (PRD 4.3).
        expiredRef.current = true;
        holdConfirmation(result.confirmation);
        router.replace("/apply/submitted");
        return;
      }
      if (result.reason === "no_draft") {
        expiredRef.current = true;
        setExpired(true);
        return;
      }
      setSubmitState(result.reason === "invalid" ? "failed" : "error");
      router.refresh(); // the failing sections now show Needs attention
      requestAnimationFrame(() => document.querySelector<HTMLElement>("#submit-alert p")?.focus());
    } finally {
      submitting.current = false;
    }
  }, [whenSaved, router, setSubmitState]);

  const ctx: ShellContext = {
    ...data,
    submit: () => void submit(),
    submitState,
    notEntered,
    setEntered,
    location,
    errors,
    notSaved,
    expired,
    savedOpen,
    closeSaved: () => setSavedOpen(false),
    values,
    setValue,
    next,
    back,
    leaveTo,
    saveLater,
  };

  return <Ctx.Provider value={ctx}>{children}</Ctx.Provider>;
}
