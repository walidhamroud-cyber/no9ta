import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";

/**
 * Validates and normalises req.body against a Zod schema.
 * On success the parsed (trimmed / coerced) value replaces req.body.
 * On failure a 400 is returned with the list of invalid fields.
 */
export function validateBody(schema: ZodType) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body ?? {});

    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));

      return res.status(400).json({
        message: errors[0]?.message ?? "Invalid request body",
        errors,
      });
    }

    req.body = result.data;
    next();
  };
}
