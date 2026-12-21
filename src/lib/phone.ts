/** Indian mobile number in any common format → "91" + 10 digits, or null. */
export function normalizeIndianPhone(raw: string): string | null {
  const d = raw.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(d) ? `91${d}` : null;
}
