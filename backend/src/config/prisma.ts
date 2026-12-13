import { PrismaMariaDb } from "@prisma/adapter-mariadb";

import { PrismaClient } from "../../generated/prisma/client";
import { allowPublicKeyRetrieval } from "./database-config.js";
import { env } from "./env.js";

const adapter = new PrismaMariaDb({
  ...env.database,
  allowPublicKeyRetrieval: allowPublicKeyRetrieval(env.database.host, process.env),
  connectionLimit: 5,
});

export const prisma = new PrismaClient({
  adapter,
});
