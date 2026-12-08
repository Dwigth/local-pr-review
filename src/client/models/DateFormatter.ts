const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['week', 604_800],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
];

/** Date helpers matching GitHub wording ("3 days ago", "Dec 8, 2026"). */
export class DateFormatter {
  private static readonly relativeFormat = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  private static readonly dayFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  private static readonly fullFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

  static relative(iso: string, now = Date.now()): string {
    const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
    for (const [unit, size] of UNITS) {
      if (Math.abs(seconds) >= size) return DateFormatter.relativeFormat.format(Math.round(seconds / size), unit);
    }
    return 'just now';
  }

  static day(iso: string): string {
    return DateFormatter.dayFormat.format(new Date(iso));
  }

  static full(iso: string): string {
    return DateFormatter.fullFormat.format(new Date(iso));
  }

  /** Local calendar day as YYYY-MM-DD, used to group commits. */
  static dayKey(iso: string): string {
    const date = new Date(iso);
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
  }
}
