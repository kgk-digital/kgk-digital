// Date and time typed in a form (card #89). The board means the time in
// Kaiserslautern; the server runs in UTC and the database stores instants.

const LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// Instant → value of <input type="datetime-local">: "2027-02-13T15:00".
export function toBerlinLocal(instant: Date): string {
  const parts = Object.fromEntries(formatter.formatToParts(instant).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

// The other way round. Null when it is no date, or a time that does not exist
// (the hour skipped in March). In the hour that comes twice in October, the
// first one is meant.
export function fromBerlinLocal(value: string): Date | null {
  if (!LOCAL.test(value)) return null;
  const asUtc = Date.parse(`${value}:00Z`);
  if (Number.isNaN(asUtc)) return null;
  // Summer time is UTC+2, winter time UTC+1.
  for (const offset of [2, 1]) {
    const instant = new Date(asUtc - offset * 3_600_000);
    if (toBerlinLocal(instant) === value) return instant;
  }
  return null;
}
