/** Link query for a filter chip: selects value, or clears it when already selected. Leaving the map view is part of every chip tap. */
export function toggleParam(params: Record<string, string | undefined>, key: string, value: string): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v && k !== "view" && k !== key) q.set(k, v);
  if (params[key] !== value) q.set(key, value);
  const s = q.toString();
  return s ? `?${s}` : "";
}
