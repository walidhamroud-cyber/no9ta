import { prisma } from "../config/prisma.js";
import { normalizeMoroccanPhone } from "../utils/phone.js";

export interface CustomerRecord {
  id: string;
  name: string | null;
  phone: string;
  pointsBalance: number;
  createdAt: Date;
}

/** Maximum number of results of a cashier search. */
export const CUSTOMER_SEARCH_LIMIT = 8;

export interface CustomerSearch {
  /** Text to look for in the name (case-insensitive). */
  name: string;
  /** Digits to look for in the phone, or null when the term has too few digits. */
  phoneDigits: string | null;
}

/**
 * Turns what the cashier typed into a search:
 *  - "1222", "61 22", "+212 612" -> digits searched in the phone (spaces ignored);
 *    a leading 0 or 00 is dropped because phones are stored as +212XXXXXXXXX
 *    ("0612" -> "612", "00212 6" -> "2126");
 *  - letters -> searched in the name.
 */
export function parseCustomerSearch(term: string): CustomerSearch {
  const name = term.trim().replace(/\s+/g, " ");
  let digits = name.replace(/\D/g, "");

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  return { name, phoneDigits: digits.length >= 2 ? digits : null };
}

/** Data access for customers (Prisma in the app, in-memory in tests). */
export interface CustomerStore {
  list(coffeeShopId: string): Promise<CustomerRecord[]>;
  search(coffeeShopId: string, search: CustomerSearch, limit: number): Promise<CustomerRecord[]>;
  findById(coffeeShopId: string, customerId: string): Promise<CustomerRecord | null>;
  listPhones(coffeeShopId: string): Promise<{ id: string; phone: string }[]>;
  create(coffeeShopId: string, data: { name: string | null; phone: string }): Promise<CustomerRecord>;
  update(customerId: string, data: { name?: string | null; phone?: string }): Promise<CustomerRecord>;
}

const customerSelect = {
  id: true,
  name: true,
  phone: true,
  pointsBalance: true,
  createdAt: true,
} as const;

export const prismaCustomerStore: CustomerStore = {
  list(coffeeShopId) {
    return prisma.customer.findMany({
      where: { coffeeShopId },
      select: customerSelect,
      orderBy: { createdAt: "desc" },
    });
  },

  search(coffeeShopId, search, limit) {
    return prisma.customer.findMany({
      where: {
        coffeeShopId,
        OR: [
          // MySQL's default collation compares case- and accent-insensitively.
          { name: { contains: search.name } },
          ...(search.phoneDigits ? [{ phone: { contains: search.phoneDigits } }] : []),
        ],
      },
      select: customerSelect,
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },

  findById(coffeeShopId, customerId) {
    return prisma.customer.findFirst({
      where: { id: customerId, coffeeShopId },
      select: customerSelect,
    });
  },

  listPhones(coffeeShopId) {
    return prisma.customer.findMany({
      where: { coffeeShopId },
      select: { id: true, phone: true },
    });
  },

  create(coffeeShopId, data) {
    return prisma.customer.create({
      data: { coffeeShopId, ...data },
      select: customerSelect,
    });
  },

  update(customerId, data) {
    return prisma.customer.update({
      where: { id: customerId },
      data,
      select: customerSelect,
    });
  },
};

/**
 * True when another customer of the shop already uses this (normalised) phone.
 * Older rows may be stored un-normalised ("0600111222"), hence the comparison
 * after normalisation.
 */
export function isPhoneUsedByAnother(
  phones: readonly { id: string; phone: string }[],
  phone: string,
  excludeCustomerId?: string
): boolean {
  return phones.some(
    (customer) =>
      customer.id !== excludeCustomerId &&
      (normalizeMoroccanPhone(customer.phone) ?? customer.phone) === phone
  );
}

export async function createCustomer(
  store: CustomerStore,
  coffeeShopId: string,
  data: { name?: string; phone: string }
) {
  const phone = normalizeMoroccanPhone(data.phone);

  if (!phone) {
    throw new Error("INVALID_PHONE");
  }

  if (isPhoneUsedByAnother(await store.listPhones(coffeeShopId), phone)) {
    throw new Error("CUSTOMER_ALREADY_EXISTS");
  }

  return store.create(coffeeShopId, { name: data.name?.trim() || null, phone });
}

export async function updateCustomer(
  store: CustomerStore,
  coffeeShopId: string,
  customerId: string,
  data: { name?: string; phone?: string }
) {
  const existing = await store.findById(coffeeShopId, customerId);

  if (!existing) {
    throw new Error("CUSTOMER_NOT_FOUND");
  }

  const changes: { name?: string | null; phone?: string } = {};

  if (data.name !== undefined) {
    changes.name = data.name.trim() || null;
  }

  if (data.phone !== undefined) {
    const phone = normalizeMoroccanPhone(data.phone);

    if (!phone) {
      throw new Error("INVALID_PHONE");
    }

    if (isPhoneUsedByAnother(await store.listPhones(coffeeShopId), phone, customerId)) {
      throw new Error("CUSTOMER_ALREADY_EXISTS");
    }

    changes.phone = phone;
  }

  return store.update(customerId, changes);
}

export function getCustomers(store: CustomerStore, coffeeShopId: string, search?: string, limit?: number) {
  if (search === undefined) {
    return store.list(coffeeShopId);
  }

  const parsed = parseCustomerSearch(search);

  if (!parsed.name) {
    return Promise.resolve([]);
  }

  return store.search(coffeeShopId, parsed, Math.min(limit ?? CUSTOMER_SEARCH_LIMIT, CUSTOMER_SEARCH_LIMIT));
}
