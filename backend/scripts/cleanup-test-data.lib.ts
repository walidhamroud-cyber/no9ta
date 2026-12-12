/**
 * Pure helpers of the test-data cleanup script (no database, no network),
 * kept separate so they can be unit-tested.
 */

/** Email domains reserved for test accounts. */
export const TEST_EMAIL_DOMAINS = ["@example.com", "@no9ta.test"] as const;

export function isTestEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return TEST_EMAIL_DOMAINS.some((domain) => normalized.endsWith(domain));
}

const LOCAL_DB_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

/**
 * Returns the reason why the cleanup must not run here, or null when it may run.
 * - never with NODE_ENV=production;
 * - only against a local database, unless CLEANUP_ALLOW_REMOTE_DB=true
 *   (protects against a dev machine pointed at the production database).
 */
export function refusalReason(environment: NodeJS.ProcessEnv): string | null {
  if (environment.NODE_ENV === "production") {
    return "NODE_ENV=production : ce script ne tourne jamais en production.";
  }

  const host = (environment.DATABASE_HOST ?? "").trim();

  if (!host) {
    return "DATABASE_HOST est vide : impossible de savoir quelle base serait nettoyée.";
  }

  if (!LOCAL_DB_HOSTS.has(host) && environment.CLEANUP_ALLOW_REMOTE_DB !== "true") {
    return (
      `La base "${host}" n'est pas locale. Si c'est bien une base de test, ` +
      "relance avec CLEANUP_ALLOW_REMOTE_DB=true."
    );
  }

  return null;
}

export interface ShopOwnership {
  shopId: string;
  ownerEmails: string[];
}

/**
 * A coffee shop is deleted only when ALL its owners are test accounts:
 * a shop co-owned by a real account is kept (only the test memberships go).
 */
export function partitionShops(shops: ShopOwnership[]): { toDelete: string[]; kept: string[] } {
  const toDelete: string[] = [];
  const kept: string[] = [];

  for (const shop of shops) {
    if (shop.ownerEmails.length > 0 && shop.ownerEmails.every(isTestEmail)) {
      toDelete.push(shop.shopId);
    } else {
      kept.push(shop.shopId);
    }
  }

  return { toDelete, kept };
}

/** The user must type this word to confirm the deletion. */
export const CONFIRMATION_WORD = "supprimer";

export function isConfirmed(answer: string): boolean {
  return answer.trim().toLowerCase() === CONFIRMATION_WORD;
}
