import "server-only";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "./env";

function createClient() {
  const config = env();
  const adapter = new PrismaMariaDb({
    host: config.DB_HOST,
    port: config.DB_PORT,
    user: config.DB_USERNAME,
    password: config.DB_PASSWORD,
    database: config.DB_DATABASE,
    connectionLimit: 10,
    // MySQL 8+ uses caching_sha2_password; allow the key exchange on local, non-TLS connections
    allowPublicKeyRetrieval: true,
    // Prisma reads and writes timestamps as UTC; make NOW() in raw SQL agree whatever the server's zone is
    initSql: "SET time_zone = '+00:00'",
  });
  return new PrismaClient({ adapter, log: config.NODE_ENV === "development" ? ["warn", "error"] : ["error"] });
}

// One client per process; dev hot reload would otherwise open a new pool on every change.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db: PrismaClient = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

export type { Prisma } from "@/generated/prisma/client";
