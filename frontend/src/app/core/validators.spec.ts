import {
  formatPhone,
  isEmailTaken,
  isPhoneTaken,
  isValidEmail,
  normalizeMoroccanPhone,
  phoneSuffix,
} from './validators';

describe('isValidEmail', () => {
  it('accepts well-formed addresses, ignoring case and surrounding spaces', () => {
    expect(isValidEmail('nora@no9ta.local')).toBe(true);
    expect(isValidEmail('  Team@No9ta.ma ')).toBe(true);
    expect(isValidEmail('first.last+tag@sub.example.com')).toBe(true);
  });

  it('rejects malformed addresses', () => {
    for (const value of ['pasunemail', '', 'a@b', '@no9ta.ma', 'nora@', 'no ra@no9ta.ma', 'nora@no9ta.']) {
      expect(isValidEmail(value), value).toBe(false);
    }
  });
});

describe('isEmailTaken', () => {
  const members = ['demo@no9ta.local', 'nora@no9ta.local'];

  it('detects duplicates after trim and regardless of case', () => {
    expect(isEmailTaken('nora@no9ta.local', members)).toBe(true);
    expect(isEmailTaken('  NORA@No9ta.Local ', members)).toBe(true);
    expect(isEmailTaken('Demo@no9ta.local', members)).toBe(true);
  });

  it('accepts a new address', () => {
    expect(isEmailTaken('sami@no9ta.local', members)).toBe(false);
  });
});

describe('normalizeMoroccanPhone', () => {
  it('normalises every accepted Moroccan mobile format to +212', () => {
    expect(normalizeMoroccanPhone('+212 612 345 678')).toBe('+212612345678');
    expect(normalizeMoroccanPhone('+212712345678')).toBe('+212712345678');
    expect(normalizeMoroccanPhone('0612345678')).toBe('+212612345678');
    expect(normalizeMoroccanPhone('07 12 34 56 78')).toBe('+212712345678');
    expect(normalizeMoroccanPhone('06-12-34-56-78')).toBe('+212612345678');
    expect(normalizeMoroccanPhone('00212 6 12 34 56 78')).toBe('+212612345678');
  });

  it('rejects invalid numbers', () => {
    for (const value of ['abc', '', '0512345678', '061234567', '06123456789', '+33612345678', '+212 812 345 678']) {
      expect(normalizeMoroccanPhone(value), value).toBeNull();
    }
  });
});

describe('isPhoneTaken', () => {
  const existing = ['+212 600 111 222', '+212600333444'];

  it('compares numbers after normalisation', () => {
    expect(isPhoneTaken('0600111222', existing)).toBe(true);
    expect(isPhoneTaken('+212600333444', existing)).toBe(true);
    expect(isPhoneTaken('06 00 33 34 44', existing)).toBe(true);
  });

  it('accepts a new number', () => {
    expect(isPhoneTaken('0600999888', existing)).toBe(false);
  });
});

describe('phone display helpers', () => {
  it('formats a normalised number for display', () => {
    expect(formatPhone('+212612345678')).toBe('+212 612 345 678');
    expect(formatPhone('0612345678')).toBe('+212 612 345 678');
  });

  it('returns the last four digits', () => {
    expect(phoneSuffix('+212 600 111 222')).toBe('1222');
  });
});

import { translateServerMessage, translateTransactionNote } from './server-messages';

describe('server message translation', () => {
  it('translates known API messages', () => {
    expect(translateServerMessage('User not found')).toBe(
      "Aucun compte n'existe avec cet email : la personne doit d'abord s'inscrire.",
    );
    expect(
      translateServerMessage('Phone must contain 6 to 20 digits (spaces, dots, dashes and a leading + are allowed)'),
    ).toBe('Téléphone invalide : 6 à 20 chiffres (espaces, points, tirets et + initial autorisés).');
    expect(translateServerMessage("You don't have permission to add products")).toBe(
      'Ton rôle ne permet pas cette action.',
    );
  });

  it('uses French accents', () => {
    expect(translateServerMessage('Internal server error')).toBe('Erreur du serveur. Réessaie dans un instant.');
    expect(translateServerMessage('Owner role cannot be changed')).toBe(
      'Le rôle du propriétaire ne peut pas être modifié.',
    );
    expect(translateServerMessage('Points reward must be at most 1000')).toBe(
      'Les points doivent être un entier entre 0 et 1000.',
    );
  });

  it('keeps unknown messages unchanged', () => {
    expect(translateServerMessage('Something new')).toBe('Something new');
  });

  it('translates notes written by older API versions', () => {
    expect(translateTransactionNote('Points earned from product: Latte')).toBe('Produit : Latte');
    expect(translateTransactionNote('Redeemed 30 points')).toBe('Rachat de 30 points');
    expect(translateTransactionNote('Boisson offerte')).toBe('Boisson offerte');
  });
});
