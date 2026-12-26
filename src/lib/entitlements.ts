import { Capacitor, registerPlugin } from '@capacitor/core';

export const SKILL_GRADING = 'skill_grading';

const CACHE_KEY = 'net-social-unlocked';

interface BillingPlugin {
  query(options: { productId: string }): Promise<{ owned: boolean; price?: string }>;
  purchase(options: { productId: string }): Promise<{ owned: boolean; pending?: boolean; cancelled?: boolean }>;
}

const Billing = registerPlugin<BillingPlugin>('Billing');

// ponytail: browser dev and VITE_DEV_UNLOCK=1 builds simulate Play Billing so the gated UI is testable
const devSim = import.meta.env.DEV || import.meta.env.VITE_DEV_UNLOCK === '1';

function readCache(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || '[]');
  } catch {
    return [];
  }
}

export function cachedOwned(id: string): boolean {
  return readCache().includes(id);
}

function setCached(id: string, owned: boolean): void {
  const next = new Set(readCache());
  if (owned) next.add(id); else next.delete(id);
  localStorage.setItem(CACHE_KEY, JSON.stringify([...next]));
}

export async function queryAddon(id: string): Promise<{ owned: boolean; price?: string }> {
  if (devSim || !Capacitor.isNativePlatform()) {
    return { owned: cachedOwned(id), price: '€1.99' };
  }
  try {
    const r = await Billing.query({ productId: id });
    setCached(id, r.owned || cachedOwned(id));
    return r;
  } catch {
    // offline or not installed from Play: keep whatever was unlocked before
    return { owned: cachedOwned(id) };
  }
}

export async function buyAddon(id: string): Promise<{ owned: boolean; pending?: boolean; cancelled?: boolean }> {
  if (devSim || !Capacitor.isNativePlatform()) {
    setCached(id, true);
    return { owned: true };
  }
  const r = await Billing.purchase({ productId: id });
  if (r.owned) setCached(id, true);
  return r;
}
