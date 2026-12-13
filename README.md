# no9ta

Application de fidélité pour coffee shops : le commerçant gère ses produits, ses clients et leurs points (gain / échange), et son équipe.

| Dossier | Stack |
| --- | --- |
| `backend/` | Node.js, Express 5, TypeScript, Prisma 7 (MySQL), JWT, Cloudinary |
| `frontend/` | Angular 21 (SSR), Tailwind CSS 4 |

## Prérequis

- Node.js 20.19+ (ou 22+)
- MySQL 8
- Un compte [Cloudinary](https://cloudinary.com) (images des produits)

## Lancer le projet en local

### 1. Backend (API sur http://localhost:3000)

```bash
cd backend
cp .env.example .env        # puis remplir les valeurs (base de données, JWT_SECRET, Cloudinary)
npm install
npm run db:generate         # génère le client Prisma
npm run db:migrate:dev      # crée / met à jour les tables
npm run dev
```

Vérification : `curl http://localhost:3000/health` doit répondre `{"status":"ok","database":"connected"}`.

### 2. Frontend (http://localhost:4200)

```bash
cd frontend
npm install
npm start
```

En développement, le frontend appelle l'API sur `http://localhost:3000/api`
(voir `frontend/src/environments/environment.development.ts`).

## Variables d'environnement (backend)

Toutes les variables sont documentées dans [`backend/.env.example`](backend/.env.example). Les plus importantes :

| Variable | Rôle |
| --- | --- |
| `DATABASE_*` / `DATABASE_URL` | Connexion MySQL (runtime / migrations Prisma) |
| `JWT_SECRET` | Secret de signature des tokens (32 caractères minimum en production) |
| `CORS_ORIGINS` | Origines autorisées à appeler l'API, séparées par des virgules |
| `TRUST_PROXY` | Nombre de proxys devant l'API (1 derrière Nginx / un hébergeur) |
| `CLOUDINARY_*` | Stockage des images produits |

Le serveur refuse de démarrer si une variable obligatoire manque.

## Nettoyer les données de test

Les comptes de test utilisent des emails en `@example.com` ou `@no9ta.test`. Pour les supprimer
avec leurs coffee shops (clients, produits, transactions, adhésions) et les images Cloudinary
de ces produits :

```bash
cd backend
npm run cleanup:test-data -- --dry-run   # affiche seulement ce qui serait supprimé
npm run cleanup:test-data                # affiche, demande de taper « supprimer », puis supprime
```

Le script refuse de tourner avec `NODE_ENV=production`, et sur une base qui n'est pas locale
(sauf `CLEANUP_ALLOW_REMOTE_DB=true`). Un shop qui a aussi un propriétaire réel est conservé.

## Mise en production

1. **Backend** : `npm ci && npm run db:generate && npm run build && npm run db:migrate:deploy && npm start`,
   avec `NODE_ENV=production` et `CORS_ORIGINS` = l'URL publique du frontend.
2. **Frontend** : renseigner l'URL publique de l'API dans `frontend/src/environments/environment.ts`,
   puis `npm ci && npm run build && npm run serve:ssr:frontend` (port `PORT`, 4000 par défaut).

## Sécurité en place

- CORS limité aux origines de `CORS_ORIGINS`
- En-têtes de sécurité HTTP (`helmet`)
- Validation des données entrantes avec `zod` (`backend/src/validation/schemas.ts`)
- Limitation de débit : 10 tentatives de connexion échouées / 15 min par IP, 5 inscriptions / heure par IP, 300 requêtes / min sur l'API
- Mots de passe hachés avec bcrypt, sessions par JWT (7 jours)

## Structure du backend

```
backend/src/
  config/        env, Prisma, Cloudinary
  middlewares/   auth, validation, rate limiting, upload, erreurs
  validation/    schémas zod des requêtes
  routes/        définition des routes Express
  controllers/   lecture de la requête / réponse HTTP
  services/      logique métier et accès base de données
```
