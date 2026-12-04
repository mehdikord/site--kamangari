// Database seeder: `npm run db:seed` (also runs after `npm run db:reset`).
// Every seeder is idempotent; running it again never duplicates rows or overwrites panel edits.
import "dotenv/config";
import { db } from "@/server/db";
import { seedAdmins } from "./seeders/admins";
import { seedCatalog } from "./seeders/catalog";
import { seedCommerce } from "./seeders/commerce";
import { seedContent } from "./seeders/content";
import { seedMediaFolders } from "./seeders/media";
import { seedSettings } from "./seeders/settings";

const steps: [string, () => Promise<void>][] = [
  ["Admins", seedAdmins],
  ["Settings", seedSettings],
  ["Media folders", seedMediaFolders],
  ["Catalogue", seedCatalog],
  ["Content", seedContent],
  ["Shipping and coupons", seedCommerce],
];

async function main() {
  console.log(`Seeding (storage: ${process.env.STORAGE_DRIVER ?? "s3"})`);
  for (const [label, run] of steps) {
    console.log(`→ ${label}`);
    await run();
  }
  console.log("Done.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
