export interface OpeningSlot {
  dayOfWeek: number; // 0 = Sunday
  opensAt: number; // minutes from midnight, local time
  closesAt: number; // < opensAt means the slot ends after midnight
}

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Day of week and minutes since midnight of `date` in the given IANA time zone. */
export function localTime(date: Date, timeZone: string): { dayOfWeek: number; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return {
    dayOfWeek: WEEKDAYS[get('weekday')] ?? 0,
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  };
}

/**
 * Whether a branch is open at `date`. A branch without any configured slot is treated as
 * always open (owners are prompted to configure hours in the dashboard).
 */
export function isOpenAt(slots: readonly OpeningSlot[], date: Date, timeZone: string): boolean {
  if (slots.length === 0) return true;
  const { dayOfWeek, minutes } = localTime(date, timeZone);
  const previousDay = (dayOfWeek + 6) % 7;
  return slots.some((s) => {
    if (s.closesAt > s.opensAt) {
      return s.dayOfWeek === dayOfWeek && minutes >= s.opensAt && minutes < s.closesAt;
    }
    // Overnight slot, e.g. 18:00 → 02:00.
    return (
      (s.dayOfWeek === dayOfWeek && minutes >= s.opensAt) ||
      (s.dayOfWeek === previousDay && minutes < s.closesAt)
    );
  });
}

export const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

export const toHHmm = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Local calendar day (YYYY-MM-DD) in the branch time zone, used for daily order numbers. */
export function localDay(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}
