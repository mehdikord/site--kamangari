"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, ExternalLink, Package, Plus, Zap } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useConfirm } from "@/components/admin/confirm";
import { IconAction, RowActions } from "@/components/admin/row-actions";
import { FilterSelect, FilterTabs, Pagination, SearchBox, Table, Td, Th, Toolbar, Tr } from "@/components/admin/table";
import { Badge, EmptyState, PageHeader, Thumb, type Tone } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { fa, faPlain, toman } from "@/lib/format";
import { deleteProducts, duplicateProduct, setProductsStatus, updateStock } from "./actions";

export interface ProductRow {
  id: number;
  name: string;
  slug: string;
  sku: string | null;
  image: string | null;
  category: string;
  type: string | null;
  brand: string | null;
  price: number;
  comparePrice: number | null;
  optionCount: number;
  stock: number;
  sold: number;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  isFlash: boolean;
  updatedAt: string;
}

export const PRODUCT_STATUS: Record<ProductRow["status"], { label: string; tone: Tone }> = {
  PUBLISHED: { label: "منتشرشده", tone: "success" },
  DRAFT: { label: "پیش‌نویس", tone: "neutral" },
  ARCHIVED: { label: "بایگانی", tone: "warning" },
};

function StockCell({ row }: { row: ProductRow }) {
  const { run, pending } = useAction();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(row.stock));

  if (editing) {
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const saved = await run(() => updateStock({ id: row.id, stock: value }), { success: "موجودی به‌روز شد." });
          if (saved !== undefined) setEditing(false);
        }}
        className="flex items-center gap-1"
      >
        <input autoFocus dir="ltr" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d۰-۹]/g, ""))} onKeyDown={(e) => e.key === "Escape" && setEditing(false)} aria-label="موجودی" className="h-8 w-16 rounded-lg border border-input px-2 text-center text-xs outline-none focus-visible:border-ring" />
        <Button type="submit" size="xs" variant="brand" disabled={pending}>ثبت</Button>
      </form>
    );
  }
  return (
    <button type="button" onClick={() => setEditing(true)} title="ویرایش سریع موجودی" className="rounded-lg px-1.5 py-1 hover:bg-mist">
      {row.stock === 0 ? <Badge tone="danger">ناموجود</Badge> : <span className={cn("font-semibold", row.stock <= 5 && "text-[#9a5b00]")}>{fa(row.stock)}</span>}
    </button>
  );
}

export function ProductsView({ rows, page, pages, total, categories, brands, statusCounts }: { rows: ProductRow[]; page: number; pages: number; total: number; categories: { value: string; label: string }[]; brands: { value: string; label: string }[]; statusCounts: Partial<Record<ProductRow["status"], number>> }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const [selected, setSelected] = useState<number[]>([]);
  const all = rows.length > 0 && rows.every((r) => selected.includes(r.id));
  const allCount = Object.values(statusCounts).reduce((sum, n) => sum + (n ?? 0), 0);

  async function remove(ids: number[]) {
    const ok = await confirm({
      title: ids.length > 1 ? `حذف ${fa(ids.length)} محصول` : "حذف محصول",
      description: "محصول، گزینه‌ها و نظرهایش حذف می‌شوند. سفارش‌های قبلی با اطلاعات ذخیره‌شده باقی می‌مانند. اگر فقط می‌خواهید دیده نشود، آن را بایگانی کنید.",
      confirmLabel: "حذف",
    });
    if (ok && (await run(() => deleteProducts({ ids }), { success: "حذف شد." })) !== undefined) setSelected([]);
  }

  return (
    <>
      <PageHeader title="محصولات" description="کاتالوگ فروشگاه، قیمت‌ها و موجودی." actions={<Button asChild variant="brand"><Link href="/admins/products/new"><Plus />محصول جدید</Link></Button>} />

      <div className="mb-3">
        <FilterTabs
          param="status"
          options={[
            { value: "", label: "همه", count: allCount },
            { value: "PUBLISHED", label: "منتشرشده", count: statusCounts.PUBLISHED ?? 0 },
            { value: "DRAFT", label: "پیش‌نویس", count: statusCounts.DRAFT ?? 0 },
            { value: "ARCHIVED", label: "بایگانی", count: statusCounts.ARCHIVED ?? 0 },
          ]}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border bg-white">
        <Toolbar>
          <SearchBox placeholder="نام، نامک یا کد کالا…" />
          <FilterSelect param="category" label="همه‌ی دسته‌ها" options={categories} />
          <FilterSelect param="brand" label="همه‌ی برندها" options={brands} />
          <FilterSelect param="stock" label="هر موجودی" options={[{ value: "in", label: "موجود" }, { value: "low", label: "رو به اتمام (۵ یا کمتر)" }, { value: "out", label: "ناموجود" }]} />
          <FilterSelect param="sort" label="جدیدترین" options={[{ value: "oldest", label: "قدیمی‌ترین" }, { value: "name", label: "نام" }, { value: "stock", label: "کمترین موجودی" }, { value: "sold", label: "پرفروش‌ترین" }]} className="ms-auto" />
        </Toolbar>

        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b bg-accent/60 px-5 py-2 text-xs">
            <span className="font-semibold">{fa(selected.length)} محصول انتخاب شده</span>
            <span className="ms-auto flex flex-wrap gap-1.5">
              <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => setProductsStatus({ ids: selected, status: "PUBLISHED" }), { success: "منتشر شد.", onSuccess: () => setSelected([]) })}>انتشار</Button>
              <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => setProductsStatus({ ids: selected, status: "DRAFT" }), { success: "به پیش‌نویس منتقل شد.", onSuccess: () => setSelected([]) })}>پیش‌نویس</Button>
              <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => setProductsStatus({ ids: selected, status: "ARCHIVED" }), { success: "بایگانی شد.", onSuccess: () => setSelected([]) })}>بایگانی</Button>
              <Button size="sm" variant="destructive" disabled={pending} onClick={() => remove(selected)}>حذف</Button>
            </span>
          </div>
        )}

        {rows.length === 0 ? (
          <EmptyState icon={Package} title="محصولی پیدا نشد" text="فیلترها را تغییر دهید یا محصول تازه‌ای اضافه کنید." action={<Button asChild variant="outline"><Link href="/admins/products/new"><Plus />محصول جدید</Link></Button>} />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th className="w-10"><Checkbox checked={all} onCheckedChange={(v) => setSelected(v ? rows.map((r) => r.id) : [])} aria-label="انتخاب همه" /></Th>
                <Th>محصول</Th>
                <Th>دسته</Th>
                <Th>قیمت</Th>
                <Th>موجودی</Th>
                <Th>فروش</Th>
                <Th>وضعیت</Th>
                <Th className="w-36"><span className="sr-only">عملیات</span></Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <Tr key={row.id} className={cn(selected.includes(row.id) && "bg-accent/30")}>
                  <Td><Checkbox checked={selected.includes(row.id)} onCheckedChange={(v) => setSelected((s) => (v ? [...s, row.id] : s.filter((x) => x !== row.id)))} aria-label={`انتخاب ${row.name}`} /></Td>
                  <Td>
                    <Link href={`/admins/products/${row.id}`} className="flex min-w-0 items-center gap-3">
                      <Thumb src={row.image} />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 font-semibold hover:text-brand">
                          <span className="line-clamp-1">{row.name}</span>
                          {row.isFlash && <Zap className="size-3.5 shrink-0 fill-flare text-flare" aria-label="تخفیف لحظه‌ای" />}
                        </span>
                        <span className="block text-[0.7rem] text-muted-foreground">{row.sku ? <span dir="ltr">{row.sku}</span> : `کد ${faPlain(row.id)}`}{row.brand && ` · ${row.brand}`}</span>
                      </span>
                    </Link>
                  </Td>
                  <Td><span className="block text-xs">{row.category}</span>{row.type && <span className="block text-[0.7rem] text-muted-foreground">{row.type}</span>}</Td>
                  <Td>
                    <span className="block font-semibold whitespace-nowrap">{toman(row.price)}</span>
                    <span className="block text-[0.7rem] text-muted-foreground">
                      {row.comparePrice ? <s>{toman(row.comparePrice)}</s> : null}
                      {row.optionCount > 1 && ` ${fa(row.optionCount)} گزینه`}
                    </span>
                  </Td>
                  <Td><StockCell row={row} /></Td>
                  <Td>{fa(row.sold)}</Td>
                  <Td><Badge tone={PRODUCT_STATUS[row.status].tone} dot>{PRODUCT_STATUS[row.status].label}</Badge></Td>
                  <Td>
                    <RowActions editHref={`/admins/products/${row.id}`} onDelete={() => remove([row.id])}>
                      {row.status === "PUBLISHED" && <IconAction label="مشاهده در سایت" icon={ExternalLink} onClick={() => window.open(`/product/${row.slug}`, "_blank", "noopener")} />}
                      <IconAction label="کپی محصول" icon={Copy} onClick={() => run(() => duplicateProduct({ id: row.id }), { success: "کپی پیش‌نویس ساخته شد.", refresh: false, onSuccess: (id) => router.push(`/admins/products/${id}`) })} />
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
