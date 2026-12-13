import type { NextFunction, Request, Response } from "express";
import multer from "multer";

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ message: "Route not found" });
}

/**
 * Last-resort error handler: turns upload errors and malformed JSON into
 * clean 4xx responses and never leaks stack traces to clients.
 */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (error instanceof multer.MulterError) {
    const message =
      error.code === "LIMIT_FILE_SIZE"
        ? "Image must be 5 MB or smaller"
        : error.message;
    return res.status(400).json({ message });
  }

  if (
    error instanceof Error &&
    error.message === "Only JPEG, PNG and WEBP images are allowed"
  ) {
    return res.status(400).json({ message: error.message });
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    (error as { type?: string }).type === "entity.parse.failed"
  ) {
    return res.status(400).json({ message: "Malformed JSON body" });
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    (error as { type?: string }).type === "entity.too.large"
  ) {
    return res.status(413).json({ message: "Request body too large" });
  }

  if (error instanceof Error && error.message === "CORS_NOT_ALLOWED") {
    return res.status(403).json({ message: "Origin not allowed" });
  }

  console.error(error);
  return res.status(500).json({ message: "Internal server error" });
}
