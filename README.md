# no9ta

Application de fidélité pour coffee shops : le commerçant gère ses produits, ses clients et leurs points (gain / échange), et son équipe.

| Dossier | Stack |
| --- | --- |
| `backend/` | Node.js, Express 5, TypeScript, Prisma 7 (MySQL), JWT, Cloudinary |
| `frontend/` | Angular 21 (site statique), Tailwind CSS 4 |

## Prérequis

- Node.js 24 (version utilisée en production ; 22.12+ fonctionne aussi en local)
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

Vérification : `curl http://localhost:3000/api/health` doit répondre `{"status":"ok","database":"connected"}`.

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
| `DATABASE_URL` (ou `DATABASE_HOST/PORT/USER/PASSWORD/NAME`) | Connexion MySQL. Les variables séparées, si présentes, ont la priorité sur l'URL |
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

## Déploiement (pilote à 0 €)

| Service | Hébergeur | Ce qui tourne |
| --- | --- | --- |
| API + base MySQL | [Railway](https://railway.com) (essai gratuit) | `backend/`, Node 24 |
| Application web | [Cloudflare Pages](https://pages.cloudflare.com) (gratuit) | `frontend/`, site statique (sans serveur SSR) |

Ordre conseillé : **1.** base + API sur Railway (pour obtenir l'URL de l'API), **2.** frontend sur
Cloudflare Pages (pour obtenir l'URL du site), **3.** retour sur Railway pour y mettre l'URL du site
(`CORS_ORIGINS`, `APP_URL`), ce qui redéploie l'API.

### 1. Backend + MySQL sur Railway

1. Nouveau projet → **Deploy from GitHub repo** → ce dépôt.
2. Dans le projet : **+ Create → Database → MySQL**. Railway crée le service `MySQL` et ses
   variables (`MYSQL_URL`, ...).
3. Service de l'API → **Settings** :

   | Réglage | Valeur |
   | --- | --- |
   | Root Directory | `/backend` |
   | Config file (Railway Config File) | `/backend/railway.json` (chemin absolu : il ne suit pas le Root Directory) |
   | Networking → Public Networking | **Generate Domain** → `https://<api>.up.railway.app` |

   `backend/railway.json` règle le reste :

   | Étape | Commande | Rôle |
   | --- | --- | --- |
   | Build | `npm ci` (automatique) puis `npm run build` | `prebuild` lance `prisma generate`, puis `tsc` |
   | Démarrage | `npm run start:prod` | `prisma migrate deploy` (jamais `migrate dev`) puis `node dist/src/server.js` |
   | Healthcheck | `GET /api/health` | 200 si l'API et la base répondent, 503 sinon |
   | Redémarrage | `ON_FAILURE`, 5 essais | |

   La version de Node est fixée à 24 (`engines` de `backend/package.json` et `backend/.node-version`).
   Le port est celui fourni par Railway dans `PORT`.
4. Service de l'API → **Variables** : voir le tableau ci-dessous. `DATABASE_URL` est une
   *référence* au service MySQL : taper `${{MySQL.MYSQL_URL}}` (adapter `MySQL` si le service a un
   autre nom). Ne pas définir `PORT` ni les `DATABASE_HOST/USER/...` : tout est lu dans
   `DATABASE_URL`.
5. Vérifier : `https://<api>.up.railway.app/api/health` → `{"status":"ok","database":"connected"}`.

**`prisma generate` et `DATABASE_URL` pendant le build** : les variables du service sont disponibles
au build, mais le réseau privé (`mysql.railway.internal`) ne l'est pas. Ce n'est pas un problème :
`prisma generate` ne se connecte pas à la base (il fonctionne même sans `DATABASE_URL`, voir
`backend/prisma.config.ts`). La connexion n'est utilisée qu'au démarrage, par `prisma migrate deploy`
puis par l'API, quand le réseau privé est disponible.

#### Variables du backend (Railway)

Jamais de vraie valeur dans ce dépôt : les exemples ci-dessous sont fictifs.

| Variable | Obligatoire | Rôle | Exemple |
| --- | --- | --- | --- |
| `NODE_ENV` | oui | Active les règles de production (CORS strict, limites basses, contrôles au démarrage) | `production` |
| `DATABASE_URL` | oui | Connexion MySQL (API et migrations) | `${{MySQL.MYSQL_URL}}` |
| `JWT_SECRET` | oui | Signature des sessions, 32 caractères minimum | `<secret aléatoire, voir plus bas>` |
| `CORS_ORIGINS` | oui | Origines autorisées à appeler l'API, séparées par des virgules | `https://no9ta.pages.dev` |
| `APP_URL` | oui | URL du site, utilisée dans les liens de réinitialisation | `https://no9ta.pages.dev` |
| `CLOUDINARY_CLOUD_NAME` | oui (images) | Compte Cloudinary | `mon-cloud` |
| `CLOUDINARY_API_KEY` | oui (images) | Clé API Cloudinary | `123456789012345` |
| `CLOUDINARY_API_SECRET` | oui (images) | Secret API Cloudinary | `<depuis le tableau de bord Cloudinary>` |
| `TRUST_PROXY` | non | Proxys devant l'API, pour l'IP réelle des clients (limites de débit). Défaut : 1 en production | `1` |
| `REGISTER_RATE_LIMIT` | non | Inscriptions par IP et par heure. Défaut : 5 en production | `5` |
| `PASSWORD_RESET_RATE_LIMIT` | non | Demandes de réinitialisation par IP et par heure. Défaut : 5 en production | `5` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | non | Envoi des emails. Vide pendant le pilote (voir plus bas) | `smtp.exemple.com`, `587`, (vide), `no9ta`, `<mot de passe SMTP>`, `No9ta <no-reply@exemple.com>` |
| `DATABASE_ALLOW_PUBLIC_KEY_RETRIEVAL` | non | Authentification MySQL 8 sans TLS. Automatique pour `*.railway.internal` et localhost | `true` |
| `PORT` | non | Fourni par Railway, ne pas définir | |

En production, l'API refuse de démarrer si `DATABASE_URL`, `JWT_SECRET` ou `APP_URL` manque, ou si
`JWT_SECRET` fait moins de 32 caractères.

### 2. Frontend sur Cloudflare Pages

**Workers & Pages → Create → Pages → Connect to Git** → ce dépôt, puis :

| Réglage | Valeur |
| --- | --- |
| Production branch | `main` |
| Framework preset | `None` |
| Root directory (advanced) | `frontend` |
| Build command | `npm run build:pages` |
| Build output directory | `dist/frontend/browser` |
| Variable d'environnement | `NO9TA_API_URL` = `https://<api>.up.railway.app` |

- `npm run build:pages` (`frontend/scripts/build-pages.mjs`) lit `NO9TA_API_URL` (avec ou sans `/api`
  à la fin), refuse une adresse absente ou en `http://`, et l'inscrit dans le build Angular
  (`--define`). Changer l'adresse de l'API = modifier la variable puis relancer un déploiement.
- Site 100 % statique : pas de SSR. Toutes les routes (`/app`, `/confidentialite`, ...) sont servies
  par `index.html` : Cloudflare Pages le fait automatiquement pour un projet sans `404.html` à la
  racine (mode « single-page application »), et le script de build vérifie qu'il n'y en a pas.
- Node 24 est lu dans `frontend/.node-version` (sinon, ajouter la variable `NODE_VERSION` = `24`).
- Les déploiements de *preview* ont une autre adresse (`https://<hash>.no9ta.pages.dev`) : l'API les
  refuse (CORS) tant qu'elle n'est pas ajoutée à `CORS_ORIGINS`.

#### Variables du frontend (Cloudflare Pages)

| Variable | Obligatoire | Rôle | Exemple |
| --- | --- | --- | --- |
| `NO9TA_API_URL` | oui | Adresse publique de l'API, lue au build | `https://no9ta-api.up.railway.app` |
| `NODE_VERSION` | non | Version de Node du build (sinon `frontend/.node-version`) | `24` |

### 3. Générer les secrets

- `JWT_SECRET` : une longue chaîne aléatoire, différente pour chaque environnement :

  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  # ou : openssl rand -hex 48
  ```

  La changer déconnecte tout le monde (les sessions existantes deviennent invalides).
- Mot de passe MySQL : généré par Railway, il est déjà dans `MYSQL_URL`, rien à saisir.
- Cloudinary : `CLOUDINARY_*` se trouvent dans le tableau de bord Cloudinary (*API Keys*).
- Ne jamais mettre ces valeurs dans le dépôt, un ticket ou un message : uniquement dans les
  variables Railway / Cloudflare (et dans `backend/.env` en local, ignoré par git).

### Mot de passe oublié pendant le pilote (sans SMTP)

Sans `SMTP_HOST`, aucun email n'est envoyé. Le site affiche toujours le même message, que le compte
existe ou non, et **ne montre jamais le lien**. Le lien est seulement écrit dans les journaux de
l'API (Railway → service de l'API → **Deployments → View logs**, chercher `[mail]`) :

```
[mail] SMTP non configuré : email NON envoyé. Lien de réinitialisation pour gerant@exemple.com (valable 1 h, usage unique) : https://no9ta.pages.dev/reinitialiser-mot-de-passe?token=...
```

Après avoir vérifié l'identité du commerçant, lui transmettre ce lien. Ce lien donne accès au
compte pendant 1 heure : limiter l'accès au projet Railway aux personnes de confiance.

## Sécurité en place

- CORS limité aux origines de `CORS_ORIGINS`
- En-têtes de sécurité HTTP (`helmet`)
- Validation des données entrantes avec `zod` (`backend/src/validation/schemas.ts`)
- Limitation de débit : 10 tentatives de connexion échouées / 15 min par IP, 5 inscriptions / heure par IP, 5 demandes de réinitialisation / heure par IP, 300 requêtes / min sur l'API (valeurs de production)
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
