// Creates the private media bucket on the S3 endpoint when it is missing.
// Run with: npm run storage:init
import "dotenv/config";
import { ensureBucket } from "@/server/storage";

ensureBucket()
  .then((result) => console.log(`Bucket "${process.env.S3_BUCKET}" ${result === "created" ? "created (private)" : "already exists"}.`))
  .catch((error) => {
    console.error("Could not reach the bucket:", error instanceof Error ? error.message : error);
    process.exit(1);
  });
