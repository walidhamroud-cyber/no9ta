import { z } from "zod";

import { normalizeMoroccanPhone } from "../utils/phone.js";

/** Maximum length of a person's name (customers, users). */
export const MAX_NAME_LENGTH = 80;

/** Maximum points a single product can reward. */
export const MAX_POINTS_PER_PRODUCT = 1000;

const trimmed = (max: number) => z.string().trim().max(max);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value === "" ? undefined : value));

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: "Invalid email address" }))
  .refine((value) => value.length <= 254, "Email is too long");

const phone = z
  .string()
  .trim()
  .regex(
    /^\+?[0-9\s.-]{6,20}$/,
    "Phone must contain 6 to 20 digits (spaces, dots, dashes and a leading + are allowed)"
  );

/** Customer phone: Moroccan mobile, stored normalised as +2126XXXXXXXX / +2127XXXXXXXX. */
const customerPhone = z
  .string()
  .transform((value, ctx) => {
    const normalized = normalizeMoroccanPhone(value);

    if (!normalized) {
      ctx.addIssue({
        code: "custom",
        message:
          "Invalid phone number: use a Moroccan mobile (+212 6XX XXX XXX, +212 7..., 06... or 07...)",
      });
      return z.NEVER;
    }

    return normalized;
  });

const shopRole =z.enum(["MANAGER", "STAFF"], {
  message: "Role must be MANAGER or STAFF",
});

/** Accepts booleans as well as "true"/"false" strings (multipart forms). */
const booleanish = z
  .union([z.boolean(), z.enum(["true", "false"])])
  .transform((value) => value === true || value === "true");

// ---- Auth -----------------------------------------------------------------

export const registerSchema = z.object({
  name: trimmed(MAX_NAME_LENGTH).min(2, "Name must contain at least 2 characters"),
  email,
  password: z
    .string()
    .min(8, "Password must contain at least 8 characters")
    .max(128, "Password must contain at most 128 characters"),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required").max(128),
});

export const forgotPasswordSchema = z.object({
  email,
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, "Invalid reset link").max(200, "Invalid reset link"),
  password: z
    .string()
    .min(8, "Password must contain at least 8 characters")
    .max(128, "Password must contain at most 128 characters"),
});

// ---- Coffee shops ---------------------------------------------------------

export const createCoffeeShopSchema = z.object({
  name: trimmed(120).min(2, "Coffee shop name is required"),
  phone: phone.optional().or(z.literal("").transform(() => undefined)),
  address: optionalText(255),
});

// ---- Customers ------------------------------------------------------------

export const createCustomerSchema = z.object({
  name: optionalText(MAX_NAME_LENGTH),
  phone: customerPhone,
});

/** Name: "" clears it. Phone: same rules as on creation. */
export const updateCustomerSchema = z
  .object({
    name: z.string().trim().max(MAX_NAME_LENGTH, `Name must contain at most ${MAX_NAME_LENGTH} characters`).optional(),
    phone: customerPhone.optional(),
  })
  .refine((data) => data.name !== undefined || data.phone !== undefined, "Nothing to update");

/** GET .../customers?search=...&limit=... */
export const customerSearchQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

// ---- Members --------------------------------------------------------------

export const addMemberSchema = z.object({
  email,
  role: shopRole,
});

export const updateMemberRoleSchema = z.object({
  role: shopRole,
});

// ---- Products -------------------------------------------------------------
// Product creation is multipart/form-data, so numbers arrive as strings.

export const createProductSchema = z.object({
  name: trimmed(120).min(1, "Product name is required"),
  description: optionalText(1000),
  price: z.coerce
    .number({ message: "Price must be a number" })
    .positive("Price must be greater than 0")
    .max(100000, "Price is too high"),
  pointsReward: z.coerce
    .number({ message: "Points reward must be a number" })
    .int("Points reward must be a positive integer or 0")
    .min(0, "Points reward must be a positive integer or 0")
    .max(MAX_POINTS_PER_PRODUCT, `Points reward must be at most ${MAX_POINTS_PER_PRODUCT}`)
    .default(0),
});

export const updateProductSchema = z.object({
    name: trimmed(120).min(1, "Product name cannot be empty").optional(),
    description: z.string().trim().max(1000).optional(),
    price: z.coerce
      .number({ message: "Price must be a number" })
      .positive("Price must be greater than 0")
      .max(100000)
      .optional(),
    pointsReward: z.coerce
      .number({ message: "Points reward must be a number" })
      .int()
      .min(0)
      .max(MAX_POINTS_PER_PRODUCT, `Points reward must be at most ${MAX_POINTS_PER_PRODUCT}`)
      .optional(),
    isActive: booleanish.optional(),
});

// ---- Points ---------------------------------------------------------------

const id = z.string().trim().min(1).max(64);

export const earnPointsSchema = z.object({
  customerId: id,
  productId: id,
});

export const redeemPointsSchema = z.object({
  customerId: id,
  points: z.coerce
    .number({ message: "Points must be a positive integer" })
    .int("Points must be a positive integer")
    .positive("Points must be a positive integer")
    .max(1000000),
  note: optionalText(255),
});
