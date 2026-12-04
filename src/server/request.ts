import "server-only";
import { headers } from "next/headers";
import { env } from "./env";

/**
 * Client IP as reported by the reverse proxy. Nginx sets X-Real-IP (see deploy/nginx.conf.example),
 * so it wins over X-Forwarded-For, which a client can prefill.
 */
export async function clientIp() {
  const list = await headers();
  const real = list.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 45);
  const forwarded = list.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (forwarded || "unknown").slice(0, 45);
}

export async function userAgent() {
  return ((await headers()).get("user-agent") ?? "").slice(0, 255);
}

/**
 * Same-origin check for route handlers that change state (Server Actions already do this).
 * Accepts the request when Origin matches the Host it was sent to or the configured APP_URL.
 */
export function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (host && originHost === host) return true;
  try {
    return originHost === new URL(env().APP_URL).host;
  } catch {
    return false;
  }
}
