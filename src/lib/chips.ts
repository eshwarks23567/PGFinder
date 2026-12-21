/**
 * Link query for a chip: selects value, or clears the key when it is already selected or value is "".
 * Every link leaves the map view unless it is the map link itself.
 */
export function toggleParam(params: Record<string, string | undefined>, key: string, value: string): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v && k !== "view" && k !== key) q.set(k, v);
  if (value && params[key] !== value) q.set(key, value);
  const s = q.toString();
  return s ? `?${s}` : "";
}
