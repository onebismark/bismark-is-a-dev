import { useEffect, useState } from 'preact/hooks';
import { db } from './db';

const KEY = 'lb-last-active';
const touch = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ } };
const lastActive = () => { try { return Number(localStorage.getItem(KEY)) || Date.now(); } catch { return Date.now(); } };

/**
 * Signs out after `minutes` without use (0 = never). Activity in any dashboard tab counts.
 * Returns seconds left once the one-minute warning starts, otherwise null.
 */
export function useIdleSignOut(initialMinutes: number) {
  const [minutes, setMinutes] = useState(initialMinutes);
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const onChange = (e: Event) => setMinutes((e as CustomEvent<number>).detail);
    addEventListener('lb-idle-change', onChange);
    return () => removeEventListener('lb-idle-change', onChange);
  }, []);

  useEffect(() => {
    if (!minutes) { setLeft(null); return; }
    touch();
    let last = 0;
    const onActivity = () => { const now = Date.now(); if (now - last > 5000) { last = now; touch(); } };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'input'];
    events.forEach((e) => addEventListener(e, onActivity, { passive: true, capture: true }));
    const timer = setInterval(() => {
      const remaining = minutes * 60 - (Date.now() - lastActive()) / 1000;
      if (remaining <= 0) {
        try { sessionStorage.setItem('lb-idle-signed-out', String(minutes)); } catch { /* ignore */ }
        db()!.auth.signOut({ scope: 'local' });
      } else setLeft(remaining <= 60 ? Math.ceil(remaining) : null);
    }, 1000);
    return () => { clearInterval(timer); events.forEach((e) => removeEventListener(e, onActivity, { capture: true })); };
  }, [minutes]);

  return { left, stay: () => { touch(); setLeft(null); } };
}
