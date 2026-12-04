// Copies media stored on the local development disk to the S3 bucket and switches those rows to "s3".
// Run once the bucket exists: npm run media:push
import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/server/db";
import { ensureBucket, putObject } from "@/server/storage";

async function main() {
  await ensureBucket();
  const pending = await db.media.findMany({ where: { disk: "local" }, orderBy: { id: "asc" } });
  console.log(`${pending.length} local file(s) to upload`);
  let done = 0;
  for (const media of pending) {
    const bytes = await readFile(path.join(process.cwd(), "storage", "media", media.path));
    await putObject("s3", media.path, bytes, media.mimeType);
    await db.media.update({ where: { id: media.id }, data: { disk: "s3" } });
    done += 1;
    if (done % 25 === 0 || done === pending.length) console.log(`  ${done}/${pending.length}`);
  }
  console.log("Done. Local copies under storage/media can be deleted.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
