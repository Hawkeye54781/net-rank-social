// ponytail: one registry + one stored set; billing plugs in here when a second format ships
export interface Format {
  id: string;
  label: string;
}

export const FORMATS: Format[] = [{ id: 'rotation', label: 'Rotating doubles' }];

const UNLOCKED_KEY = 'social-tennis-unlocked';

// ponytail: FOSS/dev builds unlock everything; a Play build reads the stored purchase set
export function unlockedFormats(): Set<string> {
  if (import.meta.env.VITE_FLAVOR !== 'play') return new Set(FORMATS.map((f) => f.id));
  try {
    return new Set<string>(JSON.parse(localStorage.getItem(UNLOCKED_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

export function availableFormats(): Format[] {
  const unlocked = unlockedFormats();
  return FORMATS.filter((f) => unlocked.has(f.id));
}
