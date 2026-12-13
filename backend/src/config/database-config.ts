/**
 * Database connection settings, without side effects (unit-tested).
 *
 * Local setup: DATABASE_HOST / DATABASE_PORT / DATABASE_USER / DATABASE_PASSWORD /
 * DATABASE_NAME. Hosted setup (Railway): only DATABASE_URL, e.g.
 * DATABASE_URL=${{MySQL.MYSQL_URL}}. MYSQL_URL is also read as a fallback.
 */
export type DatabaseConfig = {
  host: string;
  port: number;
  user: string;
  password: string | undefined;
  database: string;
};

type Environment = Record<string, string | undefined>;

/** DATABASE_URL, or MYSQL_URL as provided by a Railway MySQL service. */
export function databaseUrl(environment: Environment): string | undefined {
  return environment.DATABASE_URL?.trim() || environment.MYSQL_URL?.trim() || undefined;
}

/**
 * DATABASE_HOST and its siblings win when set; otherwise everything comes from
 * the database URL. Returns null when nothing usable is configured; throws on a
 * malformed URL.
 */
export function databaseConfig(environment: Environment): DatabaseConfig | null {
  const host = environment.DATABASE_HOST?.trim();

  if (host) {
    if (!environment.DATABASE_USER || !environment.DATABASE_NAME) {
      return null;
    }

    return {
      host,
      port: Number(environment.DATABASE_PORT ?? 3306),
      user: environment.DATABASE_USER,
      password: environment.DATABASE_PASSWORD || undefined,
      database: environment.DATABASE_NAME,
    };
  }

  const url = databaseUrl(environment);

  if (!url) {
    return null;
  }

  const invalid = new Error("DATABASE_URL must look like mysql://user:password@host:3306/database.");
  let parsed: URL;

  try {
    parsed = new URL(url);
  } catch {
    throw invalid;
  }

  const database = decodeURIComponent(parsed.pathname.replace(/^\//, ""));

  if (!["mysql:", "mariadb:"].includes(parsed.protocol) || !parsed.hostname || !parsed.username || !database) {
    throw invalid;
  }

  return {
    host: parsed.hostname,
    port: Number(parsed.port || 3306),
    user: decodeURIComponent(parsed.username),
    password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
    database,
  };
}

/**
 * MySQL 8+ uses caching_sha2_password: without TLS the driver must fetch the
 * server's public key. Allowed for a local database and Railway's private
 * network (*.railway.internal); DATABASE_ALLOW_PUBLIC_KEY_RETRIEVAL=true|false overrides.
 */
export function allowPublicKeyRetrieval(host: string, environment: Environment): boolean {
  const override = environment.DATABASE_ALLOW_PUBLIC_KEY_RETRIEVAL?.trim();

  if (override) {
    return override === "true";
  }

  return ["localhost", "127.0.0.1", "::1"].includes(host) || host.endsWith(".railway.internal");
}
