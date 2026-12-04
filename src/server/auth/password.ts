import "server-only";
import bcrypt from "bcryptjs";

// Same algorithm and cost family Laravel uses, so hashes stay portable.
const ROUNDS = 12;

export const hashPassword = (plain: string) => bcrypt.hash(plain, ROUNDS);

// Compared when the phone is unknown, so a miss takes as long as a wrong password.
const DUMMY_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKcEeO5u1H2pQq7J3/9vXv7pS2e8tJpQ0rEe6";

export async function verifyPassword(plain: string, hash: string | null | undefined) {
  if (!hash) {
    await bcrypt.compare(plain, DUMMY_HASH);
    return false;
  }
  return bcrypt.compare(plain, hash);
}
