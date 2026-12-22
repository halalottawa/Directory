/**
 * Parses listing opening hours stored as
 * "Monday: 7:00 AM - 5:00 PM, Tuesday: Closed, ..." and works out whether a
 * place is open right now in Ottawa time.
 */
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

type Range = { open: number; close: number }; // minutes from midnight; close may be > 1440 for overnight
export type WeekHours = Record<number, { closed: boolean; allDay: boolean; ranges: Range[]; text: string }>;

const DAY_RE = /(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\s*:\s*/gi;
const TIME_RE = /(\d{1,2})(?::(\d{2}))?\s*([AaPp])\.?\s*[Mm]\.?/;

function toMinutes(t: string, fallbackMeridiem?: string): { mins: number; meridiem: string } | null {
  const m = t.match(TIME_RE);
  let h: number, min: number, mer: string;
  if (m) {
    h = Number(m[1]);
    min = Number(m[2] || 0);
    mer = m[3].toUpperCase();
  } else {
    const n = t.match(/(\d{1,2})(?::(\d{2}))?/);
    if (!n || !fallbackMeridiem) return null;
    h = Number(n[1]);
    min = Number(n[2] || 0);
    mer = fallbackMeridiem;
  }
  if (h === 12) h = 0;
  if (mer === 'P') h += 12;
  return { mins: h * 60 + min, meridiem: mer };
}

export function parseOpeningHours(raw?: string | null): WeekHours | null {
  if (!raw || typeof raw !== 'string') return null;
  const parts: { day: number; text: string }[] = [];
  const matches = [...raw.matchAll(DAY_RE)];
  if (!matches.length) return null;
  matches.forEach((m, i) => {
    const start = (m.index || 0) + m[0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index || raw.length : raw.length;
    const text = raw.slice(start, end).replace(/[,;\s]+$/, '').trim();
    const name = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase();
    parts.push({ day: DAY_NAMES.indexOf(name as any), text });
  });

  const week: WeekHours = {};
  for (const { day, text } of parts) {
    const lower = text.toLowerCase();
    if (lower.includes('closed')) {
      week[day] = { closed: true, allDay: false, ranges: [], text };
      continue;
    }
    if (lower.includes('24 hours') || lower.includes('open 24')) {
      week[day] = { closed: false, allDay: true, ranges: [{ open: 0, close: 1440 }], text };
      continue;
    }
    const ranges: Range[] = [];
    text.split(/,|;/).forEach((seg) => {
      const [a, b] = seg.split(/\s*[-–—]\s*|\s+to\s+/i);
      if (!a || !b) return;
      const close = toMinutes(b);
      const open = toMinutes(a, close?.meridiem);
      if (!open || !close) return;
      let c = close.mins;
      if (c <= open.mins) c += 1440; // closes after midnight
      ranges.push({ open: open.mins, close: c });
    });
    week[day] = { closed: ranges.length === 0, allDay: false, ranges, text };
  }
  return week;
}

/** Current day (0 = Sunday) and minutes past midnight in Ottawa. */
export function getOttawaNow(date: Date = new Date()): { day: number; mins: number } {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Toronto',
    weekday: 'long',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  });
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]));
  const day = DAY_NAMES.indexOf(p.weekday as any);
  return { day: day < 0 ? date.getDay() : day, mins: Number(p.hour) * 60 + Number(p.minute) };
}

function formatMins(mins: number): string {
  const m = ((mins % 1440) + 1440) % 1440;
  let h = Math.floor(m / 60);
  const min = m % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return min ? `${h}:${String(min).padStart(2, '0')} ${ampm}` : `${h} ${ampm}`;
}

export type OpenStatus = { isOpen: boolean; label: string; today: number };

export function getOpenStatus(raw?: string | null, date: Date = new Date()): OpenStatus | null {
  const week = parseOpeningHours(raw);
  if (!week) return null;
  const { day, mins } = getOttawaNow(date);

  // Still open from yesterday's overnight range?
  const y = week[(day + 6) % 7];
  if (y && !y.closed) {
    for (const r of y.ranges) {
      if (r.close > 1440 && mins < r.close - 1440) {
        return { isOpen: true, label: `Open now · closes ${formatMins(r.close)}`, today: day };
      }
    }
  }

  const t = week[day];
  if (t && !t.closed) {
    if (t.allDay) return { isOpen: true, label: 'Open 24 hours', today: day };
    for (const r of t.ranges) {
      if (mins >= r.open && mins < r.close) {
        return { isOpen: true, label: `Open now · closes ${formatMins(r.close)}`, today: day };
      }
    }
    const later = t.ranges.filter((r) => r.open > mins).sort((a, b) => a.open - b.open)[0];
    if (later) return { isOpen: false, label: `Closed · opens ${formatMins(later.open)}`, today: day };
  }

  for (let i = 1; i <= 7; i++) {
    const d = (day + i) % 7;
    const w = week[d];
    if (w && !w.closed && w.ranges.length) {
      const first = w.ranges.slice().sort((a, b) => a.open - b.open)[0];
      const when = i === 1 ? 'tomorrow' : DAY_NAMES[d].slice(0, 3);
      return { isOpen: false, label: `Closed · opens ${when} ${formatMins(first.open)}`, today: day };
    }
  }
  return { isOpen: false, label: 'Closed', today: day };
}
