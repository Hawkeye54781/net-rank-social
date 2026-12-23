import type { AuditRecord } from '../types/social-session';

// ponytail: no roster store - regulars are derived from past sessions' player names
export function pastNames(records: AuditRecord[], exclude: string[], limit = 12): string[] {
  const excluded = new Set(exclude.map((n) => n.trim().toLowerCase()));
  const byName = new Map<string, { name: string; count: number; last: number }>();

  records.forEach((record, i) => {
    for (const raw of record.playerNames ?? []) {
      const name = raw.trim();
      const key = name.toLowerCase();
      if (!key || excluded.has(key)) continue;
      const cur = byName.get(key) ?? { name, count: 0, last: -1 };
      cur.count += 1;
      cur.last = i;
      cur.name = name;
      byName.set(key, cur);
    }
  });

  return [...byName.values()]
    .sort((a, b) => b.count - a.count || b.last - a.last)
    .slice(0, limit)
    .map((n) => n.name);
}
