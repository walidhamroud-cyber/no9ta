// Production configuration (used by `ng build`).
//
// The API address is injected at build time: `npm run build:pages` reads the
// NO9TA_API_URL environment variable (set in Cloudflare Pages) and passes it to
// the Angular build with --define. A plain `ng build` without it points to a
// local backend, which is only useful to test a production build locally.
declare const NO9TA_API_URL: string | undefined;

export const environment = {
  production: true,
  apiUrl: typeof NO9TA_API_URL === 'string' ? NO9TA_API_URL : 'http://localhost:3000/api',
};
