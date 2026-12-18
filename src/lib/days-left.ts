/**
 * Days left until applications close (PRD 4.1). The call closes at the end
 * of its closing date, UK time. Counts whole days, rounding up: on the
 * closing day itself it is 1. null once the call has closed.
 */
export function daysLeft(closingDateIso: string, now: Date): number | null {
  const closesAt = endOfUkDay(closingDateIso);
  const ms = closesAt.getTime() - now.getTime();
  if (ms <= 0) return null;
  return Math.ceil(ms / 86_400_000);
}

/** 23:59:59.999 on that date in Europe/London, as an instant. */
function endOfUkDay(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  // Midnight UTC after the closing date, moved back by London's offset that day.
  const nextMidnightUtc = Date.UTC(y, m - 1, d + 1);
  const offsetMin = londonOffsetMinutes(new Date(nextMidnightUtc));
  return new Date(nextMidnightUtc - offsetMin * 60_000 - 1);
}

/** Minutes London is ahead of UTC at that instant (0 in winter, 60 in summer). */
function londonOffsetMinutes(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const h = Number(parts.find((p) => p.type === "hour")!.value);
  const min = Number(parts.find((p) => p.type === "minute")!.value);
  const utcMin = at.getUTCHours() * 60 + at.getUTCMinutes();
  let diff = h * 60 + min - utcMin;
  if (diff < -720) diff += 1440;
  if (diff > 720) diff -= 1440;
  return diff;
}
