// Static production build for Cloudflare Pages (no SSR server).
//
//   NO9TA_API_URL=https://<backend>.up.railway.app npm run build:pages
//
// - NO9TA_API_URL: public URL of the backend, with or without the trailing /api.
// - Output: dist/frontend/browser (the folder to give to Cloudflare Pages).
// - Every route is served by index.html: Cloudflare Pages does this for any
//   project without a top-level 404.html (single-page application mode), so the
//   script checks that the output has none.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'dist', 'frontend', 'browser');

function fail(message) {
  console.error(`\n[build:pages] ${message}\n`);
  process.exit(1);
}

/** "https://x.up.railway.app", ".../", ".../api" or ".../api/" -> "https://x.up.railway.app/api" */
export function normalizeApiUrl(raw) {
  const value = (raw ?? '').trim().replace(/\/+$/, '');

  if (!value) {
    fail('NO9TA_API_URL is missing. Set it to the public URL of the backend, e.g. https://no9ta-api.up.railway.app');
  }

  let url;

  try {
    url = new URL(value);
  } catch {
    fail(`NO9TA_API_URL is not a valid URL: "${value}"`);
  }

  const local = ['localhost', '127.0.0.1'].includes(url.hostname);

  if (url.protocol !== 'https:' && !local) {
    fail(`NO9TA_API_URL must use https:// (got "${value}")`);
  }

  if (url.search || url.hash) {
    fail('NO9TA_API_URL must not contain ? or #');
  }

  return value.endsWith('/api') ? value : `${value}/api`;
}

const apiUrl = normalizeApiUrl(process.env.NO9TA_API_URL);
console.log(`[build:pages] API: ${apiUrl}`);

const ng = createRequire(import.meta.url).resolve('@angular/cli/bin/ng.js');
const build = spawnSync(
  process.execPath,
  [ng, 'build', '--configuration', 'production', '--define', `NO9TA_API_URL=${JSON.stringify(apiUrl)}`],
  { cwd: root, stdio: 'inherit' },
);

if (build.status !== 0) {
  process.exit(build.status ?? 1);
}

if (!existsSync(join(outDir, 'index.html'))) {
  fail(`${outDir}/index.html is missing.`);
}

if (existsSync(join(outDir, '404.html'))) {
  fail('404.html found in the output: Cloudflare Pages would stop serving index.html for every route.');
}

const bundles = readdirSync(outDir).filter((file) => file.endsWith('.js'));

if (!bundles.some((file) => readFileSync(join(outDir, file), 'utf8').includes(apiUrl))) {
  fail('The API URL was not found in the built JavaScript.');
}

console.log(`[build:pages] OK: ${outDir}`);
