import type { NextRequest } from "next/server";
import { currentAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { oneOf, param } from "@/server/list";
import { hit } from "@/server/rate-limit";

/** Neutralises spreadsheet formulas (CSV injection) and quotes every cell. */
function cell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

const iso = (date: Date) => date.toISOString().replace("T", " ").slice(0, 19);

/** GET /api/admins/newsletter/export?state=active|inactive — subscribers as a CSV download. */
export async function GET(request: NextRequest) {
  const admin = await currentAdmin();
  if (!admin) return new Response("unauthorized", { status: 401, headers: { "Cache-Control": "no-store" } });

  const limit = await hit(`newsletter-export:${admin.id}`, 30, 60 * 60);
  if (!limit.ok) return new Response("too many requests", { status: 429, headers: { "Retry-After": String(limit.retryAfter), "Cache-Control": "no-store" } });

  const state = oneOf(param(Object.fromEntries(request.nextUrl.searchParams), "state"), ["active", "inactive"] as const);
  const subscribers = await db.newsletterSubscriber.findMany({
    where: state ? { isActive: state === "active" } : {},
    orderBy: { id: "asc" },
    select: { mobile: true, isActive: true, createdAt: true },
  });

  const lines = [["mobile", "status", "subscribed_at_utc"].map(cell).join(",")];
  for (const s of subscribers) lines.push([s.mobile, s.isActive ? "active" : "inactive", iso(s.createdAt)].map(cell).join(","));

  const stamp = new Date().toISOString().slice(0, 10);
  // BOM so Excel opens the file as UTF-8
  return new Response(`﻿${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="newsletter-${stamp}.csv"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
