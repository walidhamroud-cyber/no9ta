import type { NextFunction, Request, Response } from "express";

import {
  requestPasswordReset,
  resetPassword,
  type PasswordResetStore,
  type SendResetEmail,
} from "../services/password-reset.service.js";

/** Same answer whether the account exists or not. */
export const FORGOT_PASSWORD_MESSAGE =
  "If an account exists for this email, a reset link has been sent";

const RESET_ERRORS: Record<string, string> = {
  RESET_TOKEN_INVALID: "Invalid reset link",
  RESET_TOKEN_EXPIRED: "This reset link has expired",
  RESET_TOKEN_USED: "This reset link has already been used",
};

export interface PasswordResetDeps {
  store: PasswordResetStore;
  sendEmail: SendResetEmail;
  appUrl: string;
  now?: () => Date;
}

export function forgotPasswordHandler(deps: PasswordResetDeps) {
  return async (req: Request, res: Response) => {
    const { email } = req.body as { email: string };

    // Answer immediately and do the work afterwards: the response time does not
    // depend on whether the account exists (no enumeration by timing either).
    res.status(200).json({ message: FORGOT_PASSWORD_MESSAGE });

    try {
      await requestPasswordReset(email, {
        store: deps.store,
        sendEmail: deps.sendEmail,
        appUrl: deps.appUrl,
        now: deps.now?.(),
      });
    } catch (error) {
      console.error("Password reset request failed:", error);
    }
  };
}

export function resetPasswordHandler(deps: PasswordResetDeps) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const { token, password } = req.body as { token: string; password: string };

    try {
      await resetPassword(token, password, { store: deps.store, now: deps.now?.() });
      return res.status(200).json({ message: "Password updated successfully" });
    } catch (error) {
      const message = error instanceof Error ? RESET_ERRORS[error.message] : undefined;

      if (message) {
        return res.status(400).json({ message });
      }

      next(error);
    }
  };
}
