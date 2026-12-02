// Unsaved-changes guard and on-device autosave for the dashboard editors.
import { useEffect, useRef } from 'preact/hooks';

const dirtyEditors = new Set<string>();

export const hasUnsaved = () => dirtyEditors.size > 0;

/** Ask before leaving an editor with unsaved changes. Returns true when it's OK to leave. */
export function confirmLeave(): boolean {
  if (!hasUnsaved()) return true;
  const ok = confirm('You have unsaved changes. Leave anyway? (A copy is kept on this device, so you can restore it next time you open the editor.)');
  if (ok) dirtyEditors.clear();
  return ok;
}

addEventListener('beforeunload', (e) => {
  if (hasUnsaved()) { e.preventDefault(); e.returnValue = ''; }
});

/**
 * Marks an editor as having unsaved changes (blocks accidental navigation) and keeps a copy
 * on this device every few seconds, so a crash, closed tab or auto sign-out loses nothing.
 * getValue is called on a timer, so it can read from places like the visual editor iframe.
 */
export function useUnsaved(key: string, dirty: boolean, getValue: () => unknown) {
  const latest = useRef(getValue);
  latest.current = getValue;
  useEffect(() => {
    if (dirty) dirtyEditors.add(key); else { dirtyEditors.delete(key); clearAutosave(key); }
    return () => { dirtyEditors.delete(key); };
  }, [key, dirty]);
  useEffect(() => {
    if (!dirty) return;
    const save = () => { try { localStorage.setItem(storageKey(key), JSON.stringify({ at: Date.now(), value: latest.current() })); } catch { /* storage full or blocked */ } };
    const t = setInterval(save, 4000);
    const onHide = () => { if (document.visibilityState === 'hidden') save(); };
    document.addEventListener('visibilitychange', onHide);
    addEventListener('pagehide', save);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onHide); removeEventListener('pagehide', save); save(); };
  }, [key, dirty]);
}

const storageKey = (key: string) => `lb-autosave:${key}`;

/** A copy saved on this device, if it's newer than `savedAt` (the version in the database). */
export function loadAutosave<T>(key: string, savedAt?: string | null): { at: number; value: T } | null {
  try {
    const raw = localStorage.getItem(storageKey(key));
    if (!raw) return null;
    const data = JSON.parse(raw) as { at: number; value: T };
    if (Date.now() - data.at > 30 * 864e5) { clearAutosave(key); return null; } // older than 30 days
    if (savedAt && new Date(savedAt).getTime() > data.at) return null;
    return data;
  } catch {
    return null;
  }
}

export function clearAutosave(key: string) {
  try { localStorage.removeItem(storageKey(key)); } catch { /* ignore */ }
}

export const ago = (ms: number) => {
  const m = Math.round((Date.now() - ms) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
};
