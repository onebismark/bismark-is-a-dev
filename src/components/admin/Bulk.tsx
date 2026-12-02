import { useEffect, useState } from 'preact/hooks';

/** Checkbox selection for lists. Clears itself when the list changes. */
export function useSelection(ids: string[]) {
  const [sel, setSel] = useState<Set<string>>(new Set());
  const key = ids.join(',');
  useEffect(() => { setSel((s) => new Set([...s].filter((id) => ids.includes(id)))); }, [key]);
  return {
    sel,
    has: (id: string) => sel.has(id),
    toggle: (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; }),
    allOn: ids.length > 0 && ids.every((id) => sel.has(id)),
    toggleAll: () => setSel((s) => (ids.length && ids.every((id) => s.has(id)) ? new Set() : new Set(ids))),
    clear: () => setSel(new Set()),
    list: () => [...sel],
  };
}

export interface BulkAction { label: string; danger?: boolean; confirm?: string; run: (ids: string[]) => Promise<void> | void }

/** Appears when items are ticked: "3 selected · Publish · Delete". */
export function BulkBar({ selection, actions }: { selection: ReturnType<typeof useSelection>; actions: BulkAction[] }) {
  const [busy, setBusy] = useState(false);
  const n = selection.sel.size;
  if (!n) return null;
  return (
    <div class="adm-bulk" role="region" aria-label="Bulk actions">
      <strong>{n} selected</strong>
      {actions.map((a) => (
        <button class={`adm-btn sm${a.danger ? ' danger' : ''}`} disabled={busy} onClick={async () => {
          if (a.confirm && !confirm(a.confirm.replace('{n}', String(n)))) return;
          setBusy(true);
          try { await a.run(selection.list()); selection.clear(); } finally { setBusy(false); }
        }}>{a.label}</button>
      ))}
      <button class="adm-btn sm" disabled={busy} onClick={selection.clear}>Clear</button>
    </div>
  );
}

export const SelectAll = ({ selection, label = 'Select all' }: { selection: ReturnType<typeof useSelection>; label?: string }) => (
  <label class="adm-check adm-selectall"><input type="checkbox" checked={selection.allOn} onChange={selection.toggleAll} /> {label}</label>
);
