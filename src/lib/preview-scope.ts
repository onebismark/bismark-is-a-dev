// Dashboard previews: while a /preview/… request is being drawn, every page reads your unsaved
// drafts (see middleware). Any page of the site can be previewed, always with the current code.
import { AsyncLocalStorage } from 'node:async_hooks';

const scope = new AsyncLocalStorage<{ token: string }>();

export const runPreview = <T>(token: string, fn: () => Promise<T>) => scope.run({ token }, fn);
/** True while drawing a dashboard preview. */
export const inPreview = () => !!scope.getStore();
/** The signed-in admin's token for this preview (for preview-only extras such as page scripts). */
export const previewToken = () => scope.getStore()?.token ?? null;
