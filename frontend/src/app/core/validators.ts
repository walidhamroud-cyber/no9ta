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

/** French label of a shop role (the API values stay OWNER / MANAGER / STAFF). */
export function roleLabel(role: string | null | undefined): string {
  switch (role) {
    case 'OWNER':
      return 'Propriétaire';
    case 'MANAGER':
      return 'Manager';
    case 'STAFF':
      return 'Équipier';
    default:
      return role ?? '';
  }
}

/** Maximum number of customers shown by the cashier search. Mirrors the backend. */
export const CUSTOMER_SEARCH_LIMIT = 8;

/**
 * Digits to look for in a phone, from what the cashier typed. Phones are stored
 * as +212XXXXXXXXX, so a leading 0 or 00 is dropped ("0612" -> "612").
 * Null when the term has fewer than 2 digits. Mirrors the backend.
 */
export function searchPhoneDigits(term: string): string | null {
  let digits = term.replace(/\D/g, '');

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  return digits.length >= 2 ? digits : null;
}

function foldText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Local version of the API search (demo mode): part of the name, or digits of the phone. */
export function filterCustomers<T extends { name?: string | null; phone: string }>(
  customers: readonly T[],
  term: string,
  limit = CUSTOMER_SEARCH_LIMIT,
): T[] {
  const text = foldText(term);

  if (!text) {
    return [];
  }

  const digits = searchPhoneDigits(term);

  return customers
    .filter(
      (customer) =>
        foldText(customer.name ?? '').includes(text) ||
        (digits !== null && customer.phone.replace(/\D/g, '').includes(digits)),
    )
    .slice(0, limit);
}

/** True when the term looks like a phone number (to prefill "Ajouter ce client"). */
export function looksLikePhone(term: string): boolean {
  return /^[\d\s.+()-]+$/.test(term.trim()) && /\d/.test(term);
}
