import { createHash, randomBytes } from "node:crypto";

import bcrypt from "bcryptjs";

/** A reset link is valid for one hour. */
export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

export function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateResetToken(): string {
  return randomBytes(32).toString("base64url");
}

export interface StoredResetToken {
  id: string;
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
}

/** Data access used by the reset flow (Prisma in the app, in-memory in tests). */
export interface PasswordResetStore {
  findUserByEmail(email: string): Promise<{ id: string; email: string; name: string } | null>;
  /** Stores a new token and invalidates the user's previous unused tokens. */
  createToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  findToken(tokenHash: string): Promise<StoredResetToken | null>;
  /**
   * Atomically marks the token as used (only if still unused) and sets the new
   * password hash. Returns false when the token was used in the meantime.
   */
  consumeToken(tokenId: string, userId: string, passwordHash: string, now: Date): Promise<boolean>;
}

export type SendResetEmail = (to: { email: string; name: string }, link: string) => Promise<void>;

/**
 * Creates a reset link and sends it. Does nothing for an unknown email, and
 * the caller always answers the same way, so accounts cannot be enumerated.
 */
export async function requestPasswordReset(
  email: string,
  deps: { store: PasswordResetStore; sendEmail: SendResetEmail; appUrl: string; now?: Date }
): Promise<void> {
  const user = await deps.store.findUserByEmail(email.trim().toLowerCase());

  if (!user) {
    return;
  }

  const token = generateResetToken();
  const now = deps.now ?? new Date();

  await deps.store.createToken(
    user.id,
    hashResetToken(token),
    new Date(now.getTime() + RESET_TOKEN_TTL_MS)
  );

  const link = `${deps.appUrl.replace(/\/+$/, "")}/reinitialiser-mot-de-passe?token=${encodeURIComponent(token)}`;

  await deps.sendEmail(user, link);
}

export type ResetError = "RESET_TOKEN_INVALID" | "RESET_TOKEN_EXPIRED" | "RESET_TOKEN_USED";

/** Sets the new password if the token is valid, unexpired and unused. Throws a ResetError otherwise. */
export async function resetPassword(
  token: string,
  newPassword: string,
  deps: { store: PasswordResetStore; now?: Date; hashPassword?: (password: string) => Promise<string> }
): Promise<void> {
  const now = deps.now ?? new Date();
  const stored = token ? await deps.store.findToken(hashResetToken(token)) : null;

  if (!stored) {
    throw new Error("RESET_TOKEN_INVALID" satisfies ResetError);
  }

  if (stored.usedAt) {
    throw new Error("RESET_TOKEN_USED" satisfies ResetError);
  }

  if (stored.expiresAt.getTime() <= now.getTime()) {
    throw new Error("RESET_TOKEN_EXPIRED" satisfies ResetError);
  }

  const passwordHash = await (deps.hashPassword ?? ((password) => bcrypt.hash(password, 12)))(newPassword);
  const consumed = await deps.store.consumeToken(stored.id, stored.userId, passwordHash, now);

  if (!consumed) {
    throw new Error("RESET_TOKEN_USED" satisfies ResetError);
  }
}
