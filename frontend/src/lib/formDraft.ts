export const DEFAULT_DRAFT_TTL_MS = 3 * 60 * 1000; // 3 minutes

interface StoredDraft<T> {
  data: T;
  expiresAt: number;
}

export function saveDraft<T>(key: string, data: T, ttlMs: number = DEFAULT_DRAFT_TTL_MS): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: StoredDraft<T> = {
      data,
      expiresAt: Date.now() + ttlMs,
    };
    localStorage.setItem(key, JSON.stringify(payload));
  } catch (err) {
    console.warn('Failed to save form draft:', err);
  }
}

export function loadDraft<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredDraft<T>;
    if (!parsed || typeof parsed.expiresAt !== 'number' || Date.now() > parsed.expiresAt) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed.data;
  } catch {
    localStorage.removeItem(key);
    return null;
  }
}

export function isDraftExpired(key: string): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as StoredDraft<unknown>;
    if (!parsed || typeof parsed.expiresAt !== 'number' || Date.now() > parsed.expiresAt) {
      localStorage.removeItem(key);
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

export function clearDraft(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}
