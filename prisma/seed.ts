// Database seeder: `npm run db:seed` (also runs after `npm run db:reset`).
// Run some steps only by naming them: `npm run db:seed -- locations` (names are matched case-insensitively).
// Every seeder is idempotent; running it again never duplicates rows or overwrites panel edits.
import "dotenv/config";
import { db } from "@/server/db";
import { seedAdmins } from "./seeders/admins";
import { seedCatalog } from "./seeders/catalog";
import { seedCommerce } from "./seeders/commerce";
import { seedContent } from "./seeders/content";
import { seedLocations } from "./seeders/locations";
import { seedMediaFolders } from "./seeders/media";
import { seedSettings } from "./seeders/settings";

const steps: [string, () => Promise<void>][] = [
  ["Admins", seedAdmins],
  ["Settings", seedSettings],
  ["Locations", seedLocations],
  ["Media folders", seedMediaFolders],
  ["Catalogue", seedCatalog],
  ["Content", seedContent],
  ["Shipping and coupons", seedCommerce],
];

async function main() {
  console.log(`Seeding (storage: ${process.env.STORAGE_DRIVER ?? "s3"})`);
  const only = process.argv.slice(2).map((name) => name.toLowerCase());
  for (const [label, run] of steps) {
    if (only.length && !only.some((name) => label.toLowerCase().includes(name))) continue;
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
