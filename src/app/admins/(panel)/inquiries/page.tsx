import type { Metadata } from "next";
import type { Prisma } from "@/generated/prisma/client";
import { digitsOnly } from "@/lib/format";
import { db } from "@/server/db";
import { listParams, oneOf, pageCount, param } from "@/server/list";
import { InquiriesView, type InquiryRow } from "./inquiries-view";

export const metadata: Metadata = { title: "پیام‌ها و درخواست‌ها" };

const TYPES = ["CONTACT", "WHOLESALE"] as const;
const BOXES = ["unread", "archived"] as const;

export default async function InquiriesPage({ searchParams }: PageProps<"/admins/inquiries">) {
  const params = await searchParams;
  const { page, per, q, skip, take } = listParams(params, 25);
  const type = oneOf(param(params, "type"), TYPES);
  const box = oneOf(param(params, "box"), BOXES);

  const digits = digitsOnly(q);
  const base: Prisma.InquiryWhereInput = {
    ...(q && { OR: [{ name: { contains: q } }, { subject: { contains: q } }, { message: { contains: q } }, ...(digits.length >= 4 ? [{ mobile: { contains: digits } }] : [])] }),
    archived: box === "archived",
    ...(box === "unread" && { readAt: null }),
  };
  const where: Prisma.InquiryWhereInput = { ...base, ...(type && { type }) };

  const [total, items, typeCounts] = await Promise.all([
    db.inquiry.count({ where }),
    db.inquiry.findMany({ where, orderBy: { id: "desc" }, skip, take }),
    db.inquiry.groupBy({ by: ["type"], where: base, _count: true }),
  ]);

  const rows: InquiryRow[] = items.map((i) => ({
    id: Number(i.id),
    type: i.type,
    name: i.name,
    mobile: i.mobile,
    subject: i.subject ?? "",
    message: i.message,
    read: !!i.readAt,
    archived: i.archived,
    ip: i.ipAddress ?? "",
    createdAt: i.createdAt.getTime(),
  }));

  const counts = Object.fromEntries(typeCounts.map((c) => [c.type, c._count])) as Partial<Record<(typeof TYPES)[number], number>>;

  return <InquiriesView rows={rows} page={page} pages={pageCount(total, per)} total={total} counts={counts} />;
}
