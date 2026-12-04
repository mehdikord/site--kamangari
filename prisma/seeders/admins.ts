import { db } from "@/server/db";
import { hashPassword } from "@/server/auth/password";

/** Default administrator. Existing accounts are left untouched, so a changed password survives re-seeding. */
export async function seedAdmins() {
  const phone = "09120000000";
  const existing = await db.admin.findUnique({ where: { phone } });
  if (existing) {
    console.log("  • admin already exists, skipped");
    return;
  }
  await db.admin.create({ data: { name: "Admin", phone, password: await hashPassword("admin123") } });
  console.log("  • admin created: 09120000000 / admin123 (change it after the first sign-in)");
}
