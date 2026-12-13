import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * DATABASE_URL, or MYSQL_URL from a Railway MySQL service.
 * `prisma generate` (run before build and tests) does not connect to the
 * database, so it also works when neither is set (CI, fresh clone, build step
 * without the private network). `prisma migrate deploy` needs a real URL.
 */
const url = process.env.DATABASE_URL?.trim() || process.env.MYSQL_URL?.trim() || undefined;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  ...(url ? { datasource: { url } } : {}),
});
