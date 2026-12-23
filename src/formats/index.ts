// ponytail: one flat registry; the whole app is paid upfront, so every format in it is unlocked.
// Billing plugs in here when a second format ships as an add-on.
export interface Format {
  id: string;
  label: string;
}

export const FORMATS: Format[] = [{ id: 'rotation', label: 'Rotating doubles' }];

export function availableFormats(): Format[] {
  return FORMATS;
}
