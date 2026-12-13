// Imported first by the tests: config/env.ts refuses to load without these.
// Values already set (e.g. from backend/.env) are kept. No database is contacted.
process.env.JWT_SECRET ??= "test-secret-for-product-permissions-0123456789";
process.env.DATABASE_HOST ??= "localhost";
process.env.DATABASE_USER ??= "test";
process.env.DATABASE_NAME ??= "test";
