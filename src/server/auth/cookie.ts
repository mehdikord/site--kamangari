// Shared by the session code and proxy.ts, so it must stay free of server-only imports.

/** In production the __Host- prefix pins the cookie to this exact host, over HTTPS, on path "/". */
export const ADMIN_COOKIE = process.env.NODE_ENV === "production" ? "__Host-kmg_admin" : "kmg_admin";

export const ADMIN_LOGIN_PATH = "/admins/login";
export const ADMIN_HOME_PATH = "/admins";
