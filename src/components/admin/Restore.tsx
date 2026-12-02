import { useState } from 'preact/hooks';
import { loadAutosave, clearAutosave, ago } from './unsaved';

/** "You have unsaved changes from 5 min ago — Restore / Discard" */
export function RestoreBanner<T>({ storageKey, savedAt, current, onRestore }: { storageKey: string; savedAt?: string | null; current: T; onRestore: (v: T) => void }) {
  const [copy, setCopy] = useState(() => {
    const c = loadAutosave<T>(storageKey, savedAt);
    return c && JSON.stringify(c.value) !== JSON.stringify(current) ? c : null;
  });
  if (!copy) return null;
  return (
    <div class="adm-msg warn adm-restore" role="status">
      <span>You have unsaved changes from {ago(copy.at)} on this device.</span>
      <span class="adm-actions">
        <button class="adm-btn sm primary" onClick={() => { onRestore(copy.value); setCopy(null); }}>Restore them</button>
        <button class="adm-btn sm" onClick={() => { clearAutosave(storageKey); setCopy(null); }}>Discard</button>
      </span>
    </div>
  );
}
