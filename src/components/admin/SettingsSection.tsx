import { SettingsEditor } from './SettingsEditor';
import * as schemas from './schemas';
import type { Field } from './fields';
import type { SettingsKey } from '../../content/defaults';

/** Lazy-loaded wrapper: picks the form schema by name so schemas aren't in the main dashboard bundle. */
export function SettingsSection({ settingsKey, schemaName, intro, viewHref, fallback }: { settingsKey: string; schemaName: string; intro?: string; viewHref?: string; fallback?: Record<string, any> }) {
  const schema = (schemas as Record<string, Field[]>)[schemaName];
  return <SettingsEditor key={settingsKey} settingsKey={settingsKey as SettingsKey} schema={schema} intro={intro} viewHref={viewHref} fallback={fallback} />;
}
