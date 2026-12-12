import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../../generated/prisma/client";
const adapter = new PrismaMariaDb({
  host: process.env.DATABASE_HOST,
  port: Number(process.env.DATABASE_PORT ?? 3306),
  user: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
  // Local MySQL 8 uses caching_sha2_password without TLS.
  allowPublicKeyRetrieval: ["localhost", "127.0.0.1", "::1"].includes(
    process.env.DATABASE_HOST ?? ""
  ),
  connectionLimit: 5,
});

export const prisma = new PrismaClient({
  adapter,
});
