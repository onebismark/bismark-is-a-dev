import { useEffect, useState } from 'preact/hooks';
import { db, friendlyError } from './db';
import { Fields, type Field } from './fields';
import { defaults, type SettingsKey } from '../../content/defaults';
import { merge } from '../../lib/content-merge';
import { publish } from './publish';
import { pickMedia } from './Media';
import { showHistory, openPreview } from './extras';
import { ContrastCheck } from './Contrast';
import { useUnsaved } from './unsaved';
import { RestoreBanner } from './Restore';
import { siteUrl } from './hosts';

/** Edits one settings section (merged over the built-in defaults) and saves it to the database. */
export function SettingsEditor({ settingsKey, schema, intro, viewHref, fallback }: { settingsKey: SettingsKey; schema: Field[]; intro?: string; viewHref?: string; /** Built-in content for settings outside SiteContent (the birthday site). */ fallback?: Record<string, any> }) {
  const base = fallback ?? defaults[settingsKey];
  const [value, setValue] = useState<Record<string, any> | null>(null);
  const [saved, setSaved] = useState<string>('');
  const [customised, setCustomised] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    db()!.from('settings').select('value').eq('key', settingsKey).maybeSingle().then(({ data, error }) => {
      if (error) setMsg({ kind: 'error', text: friendlyError(error.message) });
      const v = merge(base, data?.value ?? {}) as Record<string, any>;
      setValue(v); setSaved(JSON.stringify(v)); setCustomised(Boolean(data));
    });
  }, [settingsKey]);

  const dirty = value !== null && JSON.stringify(value) !== saved;

  useUnsaved(`settings:${settingsKey}`, dirty, () => value);

  async function save() {
    if (!value) return;
    setBusy(true); setMsg(null);
    const { error } = await db()!.from('settings').upsert({ key: settingsKey, value });
    setBusy(false);
    if (error) { setMsg({ kind: 'error', text: friendlyError(error.message) }); return; }
    setSaved(JSON.stringify(value)); setCustomised(true);
    if (fallback) { setMsg({ kind: 'ok', text: 'Saved. It’s live on the site now (visitors see it next time they open or refresh it).' }); return; }
    setMsg({ kind: 'ok', text: await publish(({ home: ['/'], blog: ['/blog'], tools: ['/'], projects_page: ['/projects'], photography: ['/photography'], links: ['/links'], til: ['/til'], cv: ['/cv'] } as Record<string, string[]>)[settingsKey] ?? []) });
  }

  async function reset() {
    if (!confirm('Reset this section to the original built-in content? Your edits here will be lost.')) return;
    setBusy(true);
    await db()!.from('settings').delete().eq('key', settingsKey);
    const v = merge(base, {}) as Record<string, any>;
    setValue(v); setSaved(JSON.stringify(v)); setCustomised(false); setBusy(false);
    setMsg({ kind: 'ok', text: 'Reset to the original content. ' + (fallback ? 'It’s live now.' : await publish()) });
  }

  if (!value) return <p class="adm-muted">Loading…</p>;

  return (
    <div class="adm-settings">
      <div class="adm-toolbar adm-sticky">
        <p class="adm-muted adm-small">{intro} {customised ? '' : <em>(showing built-in content)</em>}</p>
        <div class="adm-actions">
          {viewHref && <a class="adm-btn" href={viewHref.startsWith("/") ? siteUrl(viewHref) : viewHref} target="_blank" rel="noopener">View ↗</a>}
          {['home', 'site', 'theme'].includes(settingsKey) && (
            <button class="adm-btn" title="See your unsaved changes on the homepage" onClick={() => openPreview(`settings:${settingsKey}`, value, '')}>Preview</button>
          )}
          <button class="adm-btn" onClick={() => showHistory('settings', settingsKey, intro?.split('.')[0] || settingsKey, (d) => {
            setValue(merge(base, d.value ?? {}) as Record<string, any>);
            setMsg({ kind: 'ok', text: 'Older version loaded. Review it, then click Save & publish to make it live.' });
          })}>History</button>
          {customised && <button class="adm-btn" disabled={busy} onClick={reset}>Reset to original</button>}
          <button class="adm-btn primary" data-save disabled={busy || !dirty} onClick={save}>{busy ? 'Saving…' : dirty ? 'Save & publish' : 'Saved'}</button>
        </div>
      </div>
      <RestoreBanner storageKey={`settings:${settingsKey}`} current={JSON.parse(saved)} onRestore={(v: Record<string, any>) => setValue(merge(base, v) as Record<string, any>)} />
      {msg && <p class={`adm-msg ${msg.kind}`} role="status">{msg.text}</p>}
      <div class="adm-card">
        <Fields schema={schema} value={value} onChange={setValue} pickImage={pickMedia} />
      </div>
      {settingsKey === 'theme' && <ContrastCheck theme={value as any} />}
    </div>
  );
}
