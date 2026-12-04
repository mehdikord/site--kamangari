"use client";

import Link from "next/link";
import { ExternalLink, FileText, Lock, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useConfirm } from "@/components/admin/confirm";
import { IconAction, RowActions } from "@/components/admin/row-actions";
import { Pagination, SearchBox, Table, Td, Th, Toolbar, Tr } from "@/components/admin/table";
import { Badge, EmptyState, PageHeader } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { deletePage, togglePage } from "./actions";
import { isSystemPage, pagePath } from "./system";
import { faDay } from "@/lib/format";

export interface PageRow {
  id: number;
  title: string;
  slug: string;
  isActive: boolean;
  updatedAt: string;
}


export function PagesView({ rows, page, pages, total }: { rows: PageRow[]; page: number; pages: number; total: number }) {
  const confirm = useConfirm();
  const { run } = useAction();

  async function remove(row: PageRow) {
    const system = isSystemPage(row.slug);
    const ok = await confirm({
      title: `حذف صفحه‌ی «${row.title}»`,
      description: system
        ? `این صفحه در فروشگاه لینک شده است (${pagePath(row.slug)}). با حذف آن، لینک‌های فوتر و تسویه حساب به صفحه‌ی «پیدا نشد» می‌رسند. اگر فقط می‌خواهید دیده نشود، غیرفعالش کنید.`
        : "صفحه برای همیشه حذف می‌شود. اگر فقط می‌خواهید دیده نشود، غیرفعالش کنید.",
      confirmLabel: "حذف صفحه",
    });
    if (ok) await run(() => deletePage({ id: row.id }), { success: "صفحه حذف شد." });
  }

  return (
    <>
      <PageHeader title="صفحات" description="صفحه‌های ثابت سایت مثل قوانین و مقررات." actions={<Button asChild variant="brand"><Link href="/admins/pages/new"><Plus />صفحه‌ی جدید</Link></Button>} />
      <div className="overflow-hidden rounded-2xl border bg-white">
        <Toolbar><SearchBox placeholder="عنوان یا نامک…" /></Toolbar>
        {rows.length === 0 ? (
          <EmptyState icon={FileText} title="صفحه‌ای پیدا نشد" text="صفحه‌های ثابتی مثل حریم خصوصی یا راهنمای ارسال را اینجا بسازید." action={<Button asChild variant="outline"><Link href="/admins/pages/new"><Plus />صفحه‌ی جدید</Link></Button>} />
        ) : (
          <Table>
            <thead>
              <tr><Th>صفحه</Th><Th>نشانی</Th><Th>آخرین ویرایش</Th><Th>فعال</Th><Th className="w-28"><span className="sr-only">عملیات</span></Th></tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <Tr key={row.id}>
                  <Td>
                    <Link href={`/admins/pages/${row.id}`} className="flex items-center gap-2 font-semibold hover:text-brand">
                      {row.title}
                      {isSystemPage(row.slug) && <Badge tone="info"><Lock className="size-3" aria-hidden="true" />سیستمی</Badge>}
                    </Link>
                  </Td>
                  <Td><span dir="ltr" className="text-xs text-muted-foreground">{pagePath(row.slug)}</span></Td>
                  <Td className="text-xs whitespace-nowrap text-muted-foreground">{faDay(row.updatedAt)}</Td>
                  <Td>
                    <Switch checked={row.isActive} aria-label={`فعال بودن ${row.title}`} onCheckedChange={(isActive) => run(() => togglePage({ id: row.id, isActive }), { success: isActive ? "صفحه فعال شد." : "صفحه غیرفعال شد." })} />
                  </Td>
                  <Td>
                    <RowActions editHref={`/admins/pages/${row.id}`} onDelete={() => remove(row)}>
                      {row.isActive && <IconAction label="مشاهده در سایت" icon={ExternalLink} onClick={() => window.open(pagePath(row.slug), "_blank", "noopener")} />}
                    </RowActions>
                  </Td>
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
