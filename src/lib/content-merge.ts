// Merge saved settings over defaults (no dependencies: safe in the browser).

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Saved values override defaults; nested objects merge, arrays are replaced wholesale. */
export function merge<T>(base: T, over: unknown): T {
  if (!isObj(base) || !isObj(over)) return (over === undefined || over === null ? base : (over as T));
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(over)) {
    if (v === undefined || v === null) continue;
    out[k] = isObj((base as Record<string, unknown>)[k]) && isObj(v) ? merge((base as Record<string, unknown>)[k], v) : v;
  }
  return out as T;
}
