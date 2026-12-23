export const KEYS = {
  session: 'social-tennis-session',
  audit: 'social-tennis-audit',
  pairs: 'social-tennis-pairs',
  settings: 'social-tennis-settings',
} as const;

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
