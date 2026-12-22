import type { AuditRecord, SessionSettings } from '../types/social-session';
import { KEYS, readJson } from './storage.ts';

export const BACKUP_VERSION = 1;

export interface Backup {
  version: 1;
  sessions: AuditRecord[];
  pairs: Record<string, number>;
  settings: SessionSettings;
}

const DEFAULT_SETTINGS: SessionSettings = { runnerName: '', numCourts: 3, gradingEnabled: false };

export function buildBackup(): Backup {
  return {
    version: BACKUP_VERSION,
    sessions: readJson<AuditRecord[]>(KEYS.audit, []),
    pairs: readJson<Record<string, number>>(KEYS.pairs, {}),
    settings: readJson<SessionSettings>(KEYS.settings, DEFAULT_SETTINGS),
  };
}

// ponytail: shallow shape check only - a backup is written by this app, and a wrong file must never wipe history
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Not a valid backup file');
  }
  const b = data as Partial<Backup> | null;
  const valid =
    b &&
    b.version === BACKUP_VERSION &&
    Array.isArray(b.sessions) &&
    b.sessions.every((s) => s && typeof s.id === 'string' && Array.isArray(s.playerNames)) &&
    b.pairs !== null &&
    typeof b.pairs === 'object' &&
    b.settings !== null &&
    typeof b.settings === 'object';
  if (!valid) throw new Error('Not a valid backup file');
  return b as Backup;
}

export function applyBackup(backup: Backup): void {
  localStorage.setItem(KEYS.audit, JSON.stringify(backup.sessions));
  localStorage.setItem(KEYS.pairs, JSON.stringify(backup.pairs));
  localStorage.setItem(KEYS.settings, JSON.stringify(backup.settings));
}
