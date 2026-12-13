import { newPasswordError } from '../features/auth/password/reset-password';
import { translateServerMessage } from './server-messages';
import { filterCustomers, looksLikePhone, roleLabel, searchPhoneDigits } from './validators';

const customers = [
  { id: '1', name: 'Amina Benali', phone: '+212600111222' },
  { id: '2', name: 'Youssef Alaoui', phone: '+212600333444' },
  { id: '3', name: null, phone: '+212712341222' },
  { id: '4', name: 'Hélène Tazi', phone: '+212655667788' },
  ...Array.from({ length: 12 }, (_, i) => ({ id: `b${i}`, name: `Client Test ${i}`, phone: `+2126990000${String(i).padStart(2, '0')}` })),
];

const ids = (list: { id: string }[]) => list.map((item) => item.id);

describe('cashier customer search (demo mode)', () => {
  it('finds customers by the last 4 digits of the phone', () => {
    expect(ids(filterCustomers(customers, '1222'))).toEqual(['1', '3']);
  });

  it('accepts the local and spaced forms of the number', () => {
    expect(ids(filterCustomers(customers, '0600 333'))).toEqual(['2']);
    expect(ids(filterCustomers(customers, '+212 655'))).toEqual(['4']);
  });

  it('finds customers by part of the name, ignoring case and accents', () => {
    expect(ids(filterCustomers(customers, 'ALAOUI'))).toEqual(['2']);
    expect(ids(filterCustomers(customers, 'helene'))).toEqual(['4']);
  });

  it('returns at most 8 results, and nothing for an empty search', () => {
    expect(filterCustomers(customers, 'client test').length).toBe(8);
    expect(filterCustomers(customers, '   ')).toEqual([]);
  });

  it('extracts the phone digits to search, without the leading 0 / 00', () => {
    expect(searchPhoneDigits('06 11')).toBe('611');
    expect(searchPhoneDigits('00212 6')).toBe('2126');
    expect(searchPhoneDigits('a1')).toBeNull();
  });

  it('tells a phone from a name to prefill "Ajouter ce client"', () => {
    expect(looksLikePhone('06 12 34')).toBe(true);
    expect(looksLikePhone('+212 6')).toBe(true);
    expect(looksLikePhone('Amina')).toBe(false);
    expect(looksLikePhone('   ')).toBe(false);
  });
});

describe('roleLabel', () => {
  it('shows roles in French, whatever the API value', () => {
    expect(roleLabel('OWNER')).toBe('Propriétaire');
    expect(roleLabel('MANAGER')).toBe('Manager');
    expect(roleLabel('STAFF')).toBe('Équipier');
  });
});

describe('new password form', () => {
  it('requires 8 characters and a matching confirmation', () => {
    expect(newPasswordError('court', 'court')).toMatch(/au moins 8 caractères/);
    expect(newPasswordError('motdepasse1', 'motdepasse2')).toMatch(/pas identiques/);
    expect(newPasswordError('motdepasse1', 'motdepasse1')).toBe('');
  });

  it('translates the reset errors of the API', () => {
    expect(translateServerMessage('This reset link has expired')).toBe(
      'Ce lien a expiré (validité : 1 heure). Demande un nouveau lien.',
    );
    expect(translateServerMessage('This reset link has already been used')).toMatch(/^Ce lien a déjà été utilisé/);
    expect(translateServerMessage('If an account exists for this email, a reset link has been sent')).toMatch(
      /^Si un compte existe/,
    );
  });
});
