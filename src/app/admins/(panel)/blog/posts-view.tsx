"use client";

import { useState } from "react";
import Link from "next/link";
import { LayoutList, Newspaper, Plus } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useConfirm } from "@/components/admin/confirm";
import { RowActions } from "@/components/admin/row-actions";
import { FilterSelect, FilterTabs, Pagination, SearchBox, Table, Td, Th, Toolbar, Tr } from "@/components/admin/table";
import { Badge, EmptyState, PageHeader, Thumb, type Tone } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { fa, faDate, faDay } from "@/lib/format";
import { deletePosts, setPostsStatus } from "./actions";

export interface PostRow {
  id: number;
  title: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED";
  cover: string | null;
  category: string | null;
  author: string | null;
  publishedAt: string | null;
  updatedAt: string;
}

export const POST_STATUS: Record<PostRow["status"], { label: string; tone: Tone }> = {
  PUBLISHED: { label: "منتشرشده", tone: "success" },
  DRAFT: { label: "پیش‌نویس", tone: "neutral" },
};


/** Published state as an editor reads it: scheduled posts are published with a future date. */
function StatusCell({ row }: { row: PostRow }) {
  const scheduled = row.status === "PUBLISHED" && row.publishedAt && new Date(row.publishedAt) > new Date();
  if (scheduled) {
    return (
      <span className="flex flex-col items-start gap-1">
        <Badge tone="info" dot>زمان‌بندی‌شده</Badge>
        <span className="text-[0.7rem] text-muted-foreground">{faDate(row.publishedAt!)}</span>
      </span>
    );
  }
  return <Badge tone={POST_STATUS[row.status].tone} dot>{POST_STATUS[row.status].label}</Badge>;
}

export function PostsView({ rows, page, pages, total, categories, statusCounts }: { rows: PostRow[]; page: number; pages: number; total: number; categories: { value: string; label: string }[]; statusCounts: Partial<Record<PostRow["status"], number>> }) {
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const [selected, setSelected] = useState<number[]>([]);
  const all = rows.length > 0 && rows.every((r) => selected.includes(r.id));
  const allCount = (statusCounts.DRAFT ?? 0) + (statusCounts.PUBLISHED ?? 0);

  async function remove(ids: number[]) {
    const ok = await confirm({
      title: ids.length > 1 ? `حذف ${fa(ids.length)} نوشته` : "حذف نوشته",
      description: "نوشته برای همیشه حذف می‌شود. اگر فقط نمی‌خواهید دیده شود، آن را به پیش‌نویس برگردانید.",
      confirmLabel: "حذف",
    });
    if (ok && (await run(() => deletePosts({ ids }), { success: "حذف شد." })) !== undefined) setSelected([]);
  }

  const setStatus = (status: PostRow["status"]) =>
    run(() => setPostsStatus({ ids: selected, status }), { success: status === "PUBLISHED" ? "منتشر شد." : "به پیش‌نویس منتقل شد.", onSuccess: () => setSelected([]) });

  return (
    <>
      <PageHeader
        title="نوشته‌های وبلاگ"
        description="مقاله‌ها، راهنماهای خرید و خبرهای فروشگاه."
        actions={
          <>
            <Button asChild variant="ghost"><Link href="/admins/blog/categories"><LayoutList />دسته‌ها</Link></Button>
            <Button asChild variant="brand"><Link href="/admins/blog/new"><Plus />نوشته‌ی جدید</Link></Button>
          </>
        }
      />

      <div className="mb-3">
        <FilterTabs
          param="status"
          options={[
            { value: "", label: "همه", count: allCount },
            { value: "PUBLISHED", label: "منتشرشده", count: statusCounts.PUBLISHED ?? 0 },
            { value: "DRAFT", label: "پیش‌نویس", count: statusCounts.DRAFT ?? 0 },
          ]}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border bg-white">
        <Toolbar>
          <SearchBox placeholder="عنوان یا نامک…" />
          <FilterSelect param="category" label="همه‌ی دسته‌ها" options={categories} />
        </Toolbar>

        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b bg-accent/60 px-5 py-2 text-xs">
            <span className="font-semibold">{fa(selected.length)} نوشته انتخاب شده</span>
            <span className="ms-auto flex flex-wrap gap-1.5">
              <Button size="sm" variant="outline" disabled={pending} onClick={() => setStatus("PUBLISHED")}>انتشار</Button>
              <Button size="sm" variant="outline" disabled={pending} onClick={() => setStatus("DRAFT")}>پیش‌نویس</Button>
              <Button size="sm" variant="destructive" disabled={pending} onClick={() => remove(selected)}>حذف</Button>
            </span>
          </div>
        )}

        {rows.length === 0 ? (
          <EmptyState icon={Newspaper} title="نوشته‌ای پیدا نشد" text="فیلترها را تغییر دهید یا اولین نوشته را بنویسید." action={<Button asChild variant="outline"><Link href="/admins/blog/new"><Plus />نوشته‌ی جدید</Link></Button>} />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th className="w-10"><Checkbox checked={all} onCheckedChange={(v) => setSelected(v ? rows.map((r) => r.id) : [])} aria-label="انتخاب همه" /></Th>
                <Th>نوشته</Th>
                <Th>دسته</Th>
                <Th>نویسنده</Th>
                <Th>وضعیت</Th>
                <Th>آخرین ویرایش</Th>
                <Th className="w-24"><span className="sr-only">عملیات</span></Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <Tr key={row.id} className={cn(selected.includes(row.id) && "bg-accent/30")}>
                  <Td><Checkbox checked={selected.includes(row.id)} onCheckedChange={(v) => setSelected((s) => (v ? [...s, row.id] : s.filter((x) => x !== row.id)))} aria-label={`انتخاب ${row.title}`} /></Td>
                  <Td>
                    <Link href={`/admins/blog/${row.id}`} className="flex min-w-0 items-center gap-3">
                      <Thumb src={row.cover} className="h-11 w-16 [&_img]:object-cover" />
                      <span className="min-w-0">
                        <span className="line-clamp-1 font-semibold hover:text-brand">{row.title}</span>
                        <span dir="ltr" className="block truncate text-start text-[0.7rem] text-muted-foreground">/{row.slug}</span>
                      </span>
                    </Link>
                  </Td>
                  <Td className="text-xs">{row.category ?? <span className="text-muted-foreground">—</span>}</Td>
                  <Td className="text-xs">{row.author ?? <span className="text-muted-foreground">—</span>}</Td>
                  <Td><StatusCell row={row} /></Td>
                  <Td className="text-xs whitespace-nowrap text-muted-foreground">{faDay(row.updatedAt)}</Td>
                  <Td><RowActions editHref={`/admins/blog/${row.id}`} onDelete={() => remove([row.id])} /></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="border-t"><Pagination page={page} pages={pages} total={total} /></div>
      </div>
    </>
  );
}
