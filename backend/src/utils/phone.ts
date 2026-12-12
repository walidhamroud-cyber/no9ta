/**
 * Moroccan mobile numbers: +212 6XX XXX XXX, +212 7XX XXX XXX, 06XXXXXXXX, 07XXXXXXXX
 * (also 00212...). Spaces, dots and dashes are ignored.
 * Returns the E.164 form (+2126XXXXXXXX) or null when the number is not valid.
 */
export function normalizeMoroccanPhone(input: string): string | null {
  const compact = input.trim().replace(/[\s.\-()]/g, "");
  const match = /^(?:\+212|00212|0)([67]\d{8})$/.exec(compact);

  return match ? `+212${match[1]}` : null;
}
