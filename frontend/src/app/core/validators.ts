/** Maximum length of a person's name (customers, users). Mirrors the backend. */
export const MAX_NAME_LENGTH = 80;

/** Maximum points a single product can reward. Mirrors the backend. */
export const MAX_POINTS_PER_PRODUCT = 1000;

const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

/** Trims and lower-cases an email so two spellings of the same address compare equal. */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidEmail(value: string): boolean {
  const email = normalizeEmail(value);
  return email.length <= 254 && EMAIL_PATTERN.test(email);
}

/**
 * Moroccan mobile numbers: +212 6XX XXX XXX, +212 7..., 06..., 07... (also 00212...).
 * Spaces, dots, dashes and parentheses are ignored.
 * Returns the E.164 form (+2126XXXXXXXX) or null when the number is not valid.
 */
export function normalizeMoroccanPhone(value: string): string | null {
  const compact = value.trim().replace(/[\s.\-()]/g, '');
  const match = /^(?:\+212|00212|0)([67]\d{8})$/.exec(compact);

  return match ? `+212${match[1]}` : null;
}

/** "+212600111222" -> "+212 600 111 222". Other values are returned unchanged. */
export function formatPhone(value: string): string {
  const normalized = normalizeMoroccanPhone(value);

  if (!normalized) {
    return value;
  }

  const local = normalized.slice(4);
  return `+212 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}

/** Last 4 digits of a phone number, to tell apart customers with the same name. */
export function phoneSuffix(value: string): string {
  return value.replace(/\D/g, '').slice(-4);
}

/** True if `phone` is already used by one of `existingPhones`, compared after normalisation. */
export function isPhoneTaken(phone: string, existingPhones: readonly string[]): boolean {
  const target = normalizeMoroccanPhone(phone) ?? phone.trim();

  return existingPhones.some(
    (existing) => (normalizeMoroccanPhone(existing) ?? existing.trim()) === target,
  );
}

/** True if `email` is already in `existingEmails`, ignoring case and surrounding spaces. */
export function isEmailTaken(email: string, existingEmails: readonly string[]): boolean {
  const target = normalizeEmail(email);
  return existingEmails.some((existing) => normalizeEmail(existing) === target);
}
