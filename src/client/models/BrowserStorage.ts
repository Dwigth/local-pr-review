/** localStorage wrapper that never throws (private mode, quota, blocked storage). */
export class BrowserStorage {
  constructor(private readonly prefix = 'local-pr-review:') {}

  read<T>(key: string, fallback: T): T {
    try {
      const raw = window.localStorage.getItem(this.prefix + key);
      return raw === null ? fallback : (JSON.parse(raw) as T);
    } catch {
      return fallback;
    }
  }

  write<T>(key: string, value: T): void {
    try {
      window.localStorage.setItem(this.prefix + key, JSON.stringify(value));
    } catch {
      // Persistence is a convenience; the UI keeps working with in-memory state.
    }
  }
}
