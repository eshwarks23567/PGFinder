/** Link query for a chip: selects value, or clears the key when it is already selected or value is "". Other params carry over. */
export function toggleParam(params: Record<string, string | undefined>, key: string, value: string): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v && k !== key) q.set(k, v);
  if (value && params[key] !== value) q.set(key, value);
  const s = q.toString();
  return s ? `?${s}` : "";
}

/** Only the known keys of a query string, so junk params never travel on. */
const pick = (qs: string | null, keys: string[]) => {
  const from = new URLSearchParams(qs ?? "");
  return new URLSearchParams(keys.flatMap((k) => (from.get(k) ? [[k, from.get(k)!]] : [])));
};

const LIST_KEYS = ["max_rent", "gender", "sharing", "priority", "sort", "km"];
/** Where a PG page's back button goes: its park list with the filters and sort the visitor had. null without a valid park. */
export function backToList(park: string | null, list: string | null): string | null {
  if (!park || !/^\d+$/.test(park)) return null;
  const s = pick(list, LIST_KEYS).toString();
  return `/park/${park}${s ? `?${s}` : ""}`;
}

const NEAR_KEYS = ["q", "lat", "lng", "label", "mode", ...LIST_KEYS];
/** Where a PG page's back button goes after a place search: /near with only known keys. null without a place. */
export function backToNear(near: string | null): string | null {
  const q = pick(near, NEAR_KEYS);
  return q.get("lat") && q.get("lng") ? `/near?${q}` : null;
}
