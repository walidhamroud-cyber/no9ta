/**
 * French translations of the messages the API sends back in English.
 * Unknown messages are returned unchanged, so a new backend message still shows up.
 */
const EXACT: Record<string, string> = {
  // Auth
  'Invalid email or password': 'Identifiants invalides : email ou mot de passe incorrect.',
  'Email already exists': 'Un compte existe déjà avec cet email.',
  'Authentication required': 'Session expirée : reconnecte-toi.',
  'Invalid or expired token': 'Session expirée : reconnecte-toi.',
  'Email and password are required': 'Email et mot de passe sont requis.',
  'Name, email and password are required': 'Nom, email et mot de passe sont requis.',
  'Email is required': "L'email est requis.",
  'Invalid email address': "Format d'email invalide.",
  'Email is too long': "L'email est trop long.",
  'Name must contain at least 2 characters': 'Le nom doit contenir au moins 2 caractères.',
  'Password is required': 'Le mot de passe est requis.',
  'Password must contain at least 8 characters': 'Le mot de passe doit contenir au moins 8 caractères.',
  'Password must contain at most 128 characters': 'Le mot de passe doit contenir au plus 128 caractères.',
  'Too many login attempts, please try again in 15 minutes':
    'Trop de tentatives de connexion : réessaie dans 15 minutes.',
  'Too many accounts created from this IP, please try again later':
    'Trop de comptes créés depuis cette adresse : réessaie plus tard.',
  'Too many requests, please slow down': 'Trop de requêtes : patiente quelques instants.',

  // Coffee shops
  'Coffee shop name is required': 'Le nom du coffee shop est requis.',
  'Phone must contain 6 to 20 digits (spaces, dots, dashes and a leading + are allowed)':
    'Téléphone invalide : 6 à 20 chiffres (espaces, points, tirets et + initial autorisés).',
  'You are not a member of this coffee shop': "Tu ne fais pas partie de ce coffee shop.",

  // Members
  'User not found': "Aucun compte n'existe avec cet email : la personne doit d'abord s'inscrire.",
  'User is already a member of this coffee shop': "Ce membre fait déjà partie de l'équipe.",
  'Only the owner can add members': 'Seul le propriétaire peut ajouter des membres.',
  'Only the owner can change member roles': 'Seul le propriétaire peut changer les rôles.',
  'Only the owner can remove members': 'Seul le propriétaire peut retirer des membres.',
  'Owner cannot be removed': 'Le propriétaire ne peut pas être retiré.',
  'Owner role cannot be changed': 'Le rôle du propriétaire ne peut pas être modifié.',
  'Member not found': 'Membre introuvable.',
  'Role must be MANAGER or STAFF': 'Le rôle doit être Manager ou Équipier.',

  // Customers
  'Customer already exists in this coffee shop': 'Ce téléphone est déjà utilisé par un autre client.',
  'Customer phone is required': 'Le téléphone client est requis.',
  'Invalid phone number':
    'Téléphone invalide : utilise un mobile marocain (+212 6XX XXX XXX, +212 7..., 06... ou 07...).',
  'Invalid phone number: use a Moroccan mobile (+212 6XX XXX XXX, +212 7..., 06... or 07...)':
    'Téléphone invalide : utilise un mobile marocain (+212 6XX XXX XXX, +212 7..., 06... ou 07...).',
  'Customer not found': 'Client introuvable.',

  // Products
  'Product name is required': 'Le nom du produit est requis.',
  'Product name cannot be empty': 'Le nom du produit ne peut pas être vide.',
  'Product image is required': "L'image du produit est requise.",
  'Price must be a number': 'Le prix doit être un nombre.',
  'Price must be greater than 0': 'Le prix doit être supérieur à 0.',
  'Price is too high': 'Le prix est trop élevé.',
  'Points reward must be a number': 'Les points doivent être un nombre.',
  'Points reward must be a positive integer or 0': 'Les points doivent être un entier positif ou 0.',
  'Product not found': 'Produit introuvable.',
  'Image must be 5 MB or smaller': "L'image doit faire 5 Mo au maximum.",
  'Only JPEG, PNG and WEBP images are allowed': 'Seules les images JPEG, PNG et WEBP sont acceptées.',

  // Points
  'This product has no points reward': 'Ce produit ne rapporte aucun point : aucune opération enregistrée.',
  'Customer does not have enough points': 'Solde client insuffisant.',
  'Points must be a positive integer': 'Les points doivent être un entier positif.',

  // Generic
  'Request body too large': 'Données envoyées trop volumineuses.',
  'Malformed JSON body': 'Requête invalide.',
  'Internal server error': 'Erreur du serveur. Réessaie dans un instant.',
  'Route not found': 'Action introuvable sur le serveur.',
  'If an account exists for this email, a reset link has been sent':
    "Si un compte existe avec cet email, un lien de réinitialisation vient d'être envoyé.",
  'Invalid reset link': 'Ce lien de réinitialisation est invalide. Demande un nouveau lien.',
  'This reset link has expired': 'Ce lien a expiré (validité : 1 heure). Demande un nouveau lien.',
  'This reset link has already been used': 'Ce lien a déjà été utilisé. Demande un nouveau lien si besoin.',
  'Password updated successfully': 'Mot de passe modifié.',
  'Too many password reset requests, please try again later':
    'Trop de demandes de réinitialisation : réessaie dans une heure.',
  'Too many attempts, please try again in 15 minutes': 'Trop de tentatives : réessaie dans 15 minutes.',
  'Nothing to update': 'Aucune modification à enregistrer.',
  'Name must contain at most 80 characters': 'Le nom ne doit pas dépasser 80 caractères.',
  'Origin not allowed': "Cette adresse n'est pas autorisée à appeler le serveur.",
};

const PATTERNS: [RegExp, (...groups: string[]) => string][] = [
  [/^You don't have permission to /, () => "Ton rôle ne permet pas cette action."],
  [/^.+ (?:ID|IDs?) (?:and .+ )?(?:is|are) required$/, () => 'Requête incomplète : identifiant manquant.'],
  [/^Points reward must be at most (\d+)$/, (max) => `Les points doivent être un entier entre 0 et ${max}.`],
  [/^Too big: expected string to have <=(\d+) characters$/, (max) => `Texte trop long : ${max} caractères maximum.`],
  [/^Too small: expected string to have >=(\d+) characters$/, (min) => `Texte trop court : ${min} caractères minimum.`],
  [/^Invalid input: expected \w+, received undefined$/, () => 'Champ obligatoire manquant.'],
];

export function translateServerMessage(message: string): string {
  const text = message.trim();
  const exact = EXACT[text];

  if (exact) {
    return exact;
  }

  for (const [pattern, render] of PATTERNS) {
    const match = pattern.exec(text);
    if (match) {
      return render(...match.slice(1));
    }
  }

  return text;
}

/** Transaction notes written by older backend versions, in English. */
export function translateTransactionNote(note: string): string {
  const text = note.trim();
  const earned = /^Points earned from product: (.+)$/.exec(text);

  if (earned) {
    return `Produit : ${earned[1]}`;
  }

  const redeemed = /^Redeemed (\d+) points$/.exec(text);

  if (redeemed) {
    return `Rachat de ${redeemed[1]} points`;
  }

  return text;
}
