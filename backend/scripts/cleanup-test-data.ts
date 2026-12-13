/**
 * Deletes test data from the database and Cloudinary:
 *   - accounts whose email ends with @example.com or @no9ta.test;
 *   - the coffee shops they own (only when every owner is a test account), with
 *     their customers, products, point transactions and memberships (DB cascade);
 *   - the Cloudinary images of those products;
 *   - the memberships of test accounts in shops that are kept.
 *
 * It first prints everything it will delete, then asks for confirmation.
 * It never runs with NODE_ENV=production, and only against a local database
 * unless CLEANUP_ALLOW_REMOTE_DB=true.
 *
 * Usage (from backend/):
 *   npm run cleanup:test-data             # show, ask, delete
 *   npm run cleanup:test-data -- --dry-run  # show only
 */
import "dotenv/config";

import { createInterface } from "node:readline/promises";

import {
  CONFIRMATION_WORD,
  TEST_EMAIL_DOMAINS,
  isConfirmed,
  partitionShops,
  refusalReason,
} from "./cleanup-test-data.lib.js";

async function main() {
  const refusal = refusalReason(process.env);

  if (refusal) {
    console.error(`Nettoyage refusé. ${refusal}`);
    process.exitCode = 1;
    return;
  }

  const dryRun = process.argv.includes("--dry-run");

  // Imported only once the environment is known to be safe.
  const { prisma } = await import("../src/config/prisma.js");

  try {
    // ---- 1. Collect what would be deleted ------------------------------------
    const testUsers = await prisma.user.findMany({
      where: {
        OR: TEST_EMAIL_DOMAINS.map((domain) => ({ email: { endsWith: domain } })),
      },
      select: { id: true, email: true, name: true },
      orderBy: { email: "asc" },
    });

    if (testUsers.length === 0) {
      console.log(`Aucun compte de test (${TEST_EMAIL_DOMAINS.join(", ")}) : rien à supprimer.`);
      return;
    }

    const testUserIds = testUsers.map((user) => user.id);

    const ownedShops = await prisma.coffeeShop.findMany({
      where: {
        members: { some: { userId: { in: testUserIds }, role: "OWNER" } },
      },
      select: {
        id: true,
        name: true,
        members: {
          select: { role: true, user: { select: { id: true, email: true } } },
        },
        _count: {
          select: { customers: true, products: true, transactions: true, members: true },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    const { toDelete, kept } = partitionShops(
      ownedShops.map((shop) => ({
        shopId: shop.id,
        ownerEmails: shop.members
          .filter((member) => member.role === "OWNER")
          .map((member) => member.user.email),
      }))
    );

    const shopsToDelete = ownedShops.filter((shop) => toDelete.includes(shop.id));
    const shopsKept = ownedShops.filter((shop) => kept.includes(shop.id));

    const images = await prisma.product.findMany({
      where: { coffeeShopId: { in: toDelete } },
      select: { name: true, imagePublicId: true, coffeeShop: { select: { name: true } } },
    });

    // Real (non-test) accounts that lose their membership because the shop is deleted.
    const realMembersAffected = shopsToDelete.flatMap((shop) =>
      shop.members
        .filter((member) => !testUserIds.includes(member.user.id))
        .map((member) => `${member.user.email} (${member.role} de « ${shop.name} »)`)
    );

    // Test accounts that are members of shops that are NOT deleted.
    const otherMemberships = await prisma.coffeeShopMember.findMany({
      where: { userId: { in: testUserIds }, coffeeShopId: { notIn: toDelete } },
      select: { role: true, user: { select: { email: true } }, coffeeShop: { select: { name: true } } },
    });

    // ---- 2. Show it -----------------------------------------------------------
    const total = (key: "customers" | "products" | "transactions" | "members") =>
      shopsToDelete.reduce((sum, shop) => sum + shop._count[key], 0);

    console.log("\n=== Nettoyage des données de test ===");
    console.log(`Base : ${process.env.DATABASE_NAME ?? "?"} sur ${process.env.DATABASE_HOST}\n`);

    console.log(`Comptes à supprimer (${testUsers.length}) :`);
    for (const user of testUsers) console.log(`  - ${user.email}  (${user.name})`);

    console.log(`\nCoffee shops à supprimer (${shopsToDelete.length}) :`);
    for (const shop of shopsToDelete) {
      const c = shop._count;
      console.log(
        `  - ${shop.name}  [${shop.id}] : ${c.customers} client(s), ${c.products} produit(s), ` +
          `${c.transactions} transaction(s), ${c.members} adhésion(s)`
      );
    }
    console.log(
      `  Total : ${total("customers")} client(s), ${total("products")} produit(s), ` +
        `${total("transactions")} transaction(s), ${total("members")} adhésion(s)`
    );

    console.log(`\nImages Cloudinary à supprimer (${images.length}) :`);
    for (const image of images) {
      console.log(`  - ${image.imagePublicId}  (${image.name}, ${image.coffeeShop.name})`);
    }

    if (realMembersAffected.length > 0) {
      console.log(`\n⚠ Comptes NON test qui perdent leur accès à un shop supprimé (${realMembersAffected.length}) :`);
      for (const line of realMembersAffected) console.log(`  - ${line}`);
    }

    if (otherMemberships.length > 0) {
      console.log(`\nAdhésions de comptes test dans des shops conservés (retirées avec le compte) :`);
      for (const m of otherMemberships) console.log(`  - ${m.user.email} : ${m.role} de « ${m.coffeeShop.name} »`);
    }

    if (shopsKept.length > 0) {
      console.log(`\nShops conservés car ils ont aussi un propriétaire réel (${shopsKept.length}) :`);
      for (const shop of shopsKept) console.log(`  - ${shop.name}  [${shop.id}]`);
    }

    if (dryRun) {
      console.log("\n--dry-run : rien n'a été supprimé.");
      return;
    }

    // ---- 3. Confirm -------------------------------------------------------------
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await rl.question(
      `\nCette suppression est définitive. Tape « ${CONFIRMATION_WORD} » pour confirmer : `
    );
    rl.close();

    if (!isConfirmed(answer)) {
      console.log("Annulé : rien n'a été supprimé.");
      return;
    }

    // ---- 4. Delete: database first (atomic), then Cloudinary --------------------
    // Shops cascade to members, products, customers and transactions;
    // users cascade to their remaining memberships.
    const [deletedShops, deletedUsers] = await prisma.$transaction([
      prisma.coffeeShop.deleteMany({ where: { id: { in: toDelete } } }),
      prisma.user.deleteMany({ where: { id: { in: testUserIds } } }),
    ]);

    console.log(
      `\nBase : ${deletedShops.count} coffee shop(s) et ${deletedUsers.count} compte(s) supprimés ` +
        "(avec leurs clients, produits, transactions et adhésions)."
    );

    if (images.length > 0) {
      const { cloudinary } = await import("../src/config/cloudinary.js");
      const failed: string[] = [];
      let notFound = 0;

      for (const image of images) {
        try {
          const result = (await cloudinary.uploader.destroy(image.imagePublicId)) as { result?: string };
          if (result.result === "not found") notFound += 1;
          else if (result.result !== "ok") failed.push(`${image.imagePublicId} (${result.result ?? "réponse inconnue"})`);
        } catch (error) {
          failed.push(`${image.imagePublicId} (${error instanceof Error ? error.message : String(error)})`);
        }
      }

      console.log(
        `Cloudinary : ${images.length - failed.length - notFound} image(s) supprimée(s)` +
          (notFound ? `, ${notFound} déjà absente(s)` : "") +
          "."
      );

      if (failed.length > 0) {
        console.error(`⚠ ${failed.length} image(s) non supprimée(s), à retirer à la main dans Cloudinary :`);
        for (const line of failed) console.error(`  - ${line}`);
        process.exitCode = 1;
      }
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
