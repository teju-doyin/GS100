"use client";

import { useEffect, useState } from "react";
import { daysLeft } from "@/lib/days-left";

/**
 * "50 days left" (PRD 4.1): added in the browser on top of the static page
 * (PRD 9.5.3), so the server HTML never holds a stale count. Renders nothing
 * until it knows the count, and nothing once the call has closed. The page
 * renders it only when a closing date is set.
 */
export function DaysLeft({ closingDateIso, words }: { closingDateIso: string; words: { one: string; other: string } }) {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setN(daysLeft(closingDateIso, new Date()));
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, [closingDateIso]);
  if (n === null) return null;
  return (
    <p id="days-left" className="text-3xl font-bold text-blue">
      {n} {n === 1 ? words.one : words.other}
    </p>
  );
}
