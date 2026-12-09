import "server-only";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  APP_URL: z.url().default("http://localhost:3000"),
  DB_HOST: z.string().min(1).default("127.0.0.1"),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_DATABASE: z.string().min(1),
  DB_USERNAME: z.string().min(1),
  DB_PASSWORD: z.string().default(""),
  S3_ENDPOINT: z.url(),
  S3_REGION: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY: z.string().min(1),
  S3_SECRET_KEY: z.string().min(1),
  STORAGE_DRIVER: z.enum(["s3", "local"]).default("s3"),
  UPLOAD_MAX_IMAGE_MB: z.coerce.number().positive().default(10),
  UPLOAD_MAX_VIDEO_MB: z.coerce.number().positive().default(200),
  UPLOAD_MAX_FILE_MB: z.coerce.number().positive().default(25),
  /**
   * How login codes are delivered. "fake" sends nothing and every code is OTP_TEST_CODE, so sign-in
   * works before an SMS account is connected; "kavenegar" sends real SMS through Kavenegar.
   */
  SMS_DRIVER: z.enum(["fake", "kavenegar"]).default("fake"),
  OTP_TEST_CODE: z
    .string()
    .regex(/^\d{6}$/)
    .default("123456"),
  KAVENEGAR_API_KEY: z.string().default(""),
  /** Name of the verify (lookup) template defined in the Kavenegar panel; its %token is the code. */
  KAVENEGAR_OTP_TEMPLATE: z.string().default(""),
  /** Test gateway that settles payments without a bank. Always on in development; production needs "true". */
  PAYMENT_SIMULATOR: z
    .enum(["true", "false", ""])
    .default("")
    .transform((value) => value === "true"),
});

type Env = z.infer<typeof schema>;
let cached: Env | undefined;

/** Validated server environment. Read lazily so `next build` does not need secrets. */
export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Invalid or missing environment variables: ${fields}`);
  }
  cached = parsed.data;
  return cached;
}

export const isProduction = process.env.NODE_ENV === "production";
