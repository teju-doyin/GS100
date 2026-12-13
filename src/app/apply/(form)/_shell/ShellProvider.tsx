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
import { locationPath, nextLocation, parseLocation, prevLocation, type Location } from "@/lib/steps";
import { validateRendered, type Errors } from "@/lib/validation/rendered";
import { saveStep, type SaveInput } from "../actions";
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
  setValue: (loc: Location, key: string, value: unknown) => void;
  next: () => void;
  back: () => void;
  /** Call from a side-panel link's onClick: saves the current step, then the link navigates. */
  leaveTo: (step: number) => void;
  saveLater: () => void;
};

const Ctx = createContext<ShellContext | null>(null);

export function useShell(): ShellContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useShell must be used inside ShellProvider");
  return ctx;
}

const RETRY_MS = [2000, 5000, 10000, 20000, 30000];
const keyOf = (loc: Location) => `${loc.step}/${loc.sub ?? ""}`;

function focusFirstInvalid(errors: Errors) {
  const first = Object.keys(errors)[0];
  if (!first) return;
  const el =
    document.getElementById(first) ?? document.querySelector<HTMLElement>(`[data-field="${CSS.escape(first)}"]`);
  el?.scrollIntoView({ block: "center" });
  el?.focus();
}

export function ShellProvider({ data, children }: { data: ShellData; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const location = useMemo<Location | null>(() => {
    const loc = parseLocation(pathname);
    // A skipped category has no sub-steps: it shows its "not entering" panel.
    return loc && data.notEntered.includes(loc.step) ? { step: loc.step, sub: null } : loc;
  }, [pathname, data.notEntered]);

  const isEntered = useCallback((step: number) => !data.notEntered.includes(step), [data.notEntered]);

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
  const values = useCallback((loc: Location) => store.current.get(keyOf(loc)) ?? {}, []);
  const setValue = useCallback((loc: Location, key: string, value: unknown) => {
    store.current.set(keyOf(loc), { ...(store.current.get(keyOf(loc)) ?? {}), [key]: value });
    rerender((n) => n + 1);
  }, []);

  // New page: move focus to its heading for screen readers.
  useEffect(() => {
    document.querySelector<HTMLElement>("main h1")?.focus();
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

  const ctx: ShellContext = {
    ...data,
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
