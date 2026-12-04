"use client";

import { useState } from "react";
import Link from "next/link";
import { LayoutList, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/admin/confirm";
import { NumberField, TextAreaField, TextField, useFormValues } from "@/components/admin/fields";
import { FormDialog } from "@/components/admin/form-dialog";
import { RowActions } from "@/components/admin/row-actions";
import { Pagination, SearchBox, Table, Td, Th, Toolbar, Tr } from "@/components/admin/table";
import { EmptyState, PageHeader } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { fa } from "@/lib/format";
import { toSlug } from "@/lib/validation";
import { deletePostCategory, savePostCategory } from "./actions";

export interface PostCategoryRow {
  id: number;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  posts: number;
}

const EMPTY = { name: "", slug: "", description: "", sortOrder: "0" };

function CategoryDialog({ category, open, onClose }: { category: PostCategoryRow | null; open: boolean; onClose: () => void }) {
  const { run, pending, errors } = useAction();
  const { values, set } = useFormValues(category ? { ...category, sortOrder: String(category.sortOrder) } : EMPTY);
  const [slugTouched, setSlugTouched] = useState(!!category);

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={category ? `ویرایش دسته‌ی «${category.name}»` : "دسته‌ی جدید وبلاگ"}
      size="sm"
      pending={pending}
      onSubmit={() =>
        run(() => savePostCategory({ id: category?.id, name: values.name, slug: values.slug, description: values.description, sortOrder: Number(values.sortOrder) || 0 }), {
          success: category ? "دسته ذخیره شد." : "دسته اضافه شد.",
          onSuccess: onClose,
        })
      }
    >
      <TextField label="نام دسته" required value={values.name} error={errors.name} maxLength={100} onChange={(v) => { set("name", v); if (!slugTouched) set("slug", toSlug(v)); }} />
      <TextField label="نامک (slug)" required dir="ltr" value={values.slug} error={errors.slug} maxLength={120} onChange={(v) => { setSlugTouched(true); set("slug", v); }} />
      <TextAreaField label="توضیحات" value={values.description} error={errors.description} maxLength={255} onChange={(v) => set("description", v)} rows={2} />
      <NumberField label="ترتیب نمایش" value={values.sortOrder} error={errors.sortOrder} onChange={(v) => set("sortOrder", v)} hint="عدد کمتر، جلوتر." />
    </FormDialog>
  );
}

export function PostCategoriesView({ rows, page, pages, total }: { rows: PostCategoryRow[]; page: number; pages: number; total: number }) {
  const confirm = useConfirm();
  const { run } = useAction();
  const [editing, setEditing] = useState<PostCategoryRow | null>(null);
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(0);

  const openDialog = (category: PostCategoryRow | null) => {
    setEditing(category);
    setKey((k) => k + 1);
    setOpen(true);
  };

  async function remove(category: PostCategoryRow) {
    const ok = await confirm({
      title: `حذف دسته‌ی «${category.name}»`,
      description: category.posts ? `${fa(category.posts)} نوشته در این دسته است. نوشته‌ها حذف نمی‌شوند و فقط بدون دسته می‌مانند.` : "این دسته برای همیشه حذف می‌شود.",
      confirmLabel: "حذف دسته",
    });
    if (ok) await run(() => deletePostCategory({ id: category.id }), { success: "دسته حذف شد." });
  }

  return (
    <>
      <PageHeader
        back={{ href: "/admins/blog", label: "نوشته‌های وبلاگ" }}
        title="دسته‌های وبلاگ"
        description="گروه‌بندی نوشته‌ها برای مرور و فیلتر در وبلاگ."
        actions={<Button variant="brand" onClick={() => openDialog(null)}><Plus />دسته‌ی جدید</Button>}
      />
      <div className="overflow-hidden rounded-2xl border bg-white">
        <Toolbar><SearchBox placeholder="جست‌وجوی دسته…" /></Toolbar>
        {rows.length === 0 ? (
          <EmptyState icon={LayoutList} title="دسته‌ای پیدا نشد" text="برای مرتب کردن نوشته‌ها، اولین دسته را بسازید." action={<Button variant="outline" onClick={() => openDialog(null)}><Plus />دسته‌ی جدید</Button>} />
        ) : (
          <Table>
            <thead>
              <tr><Th>دسته</Th><Th>نامک</Th><Th>نوشته‌ها</Th><Th>ترتیب</Th><Th className="w-24"><span className="sr-only">عملیات</span></Th></tr>
            </thead>
            <tbody>
              {rows.map((category) => (
                <Tr key={category.id}>
                  <Td>
                    <button type="button" onClick={() => openDialog(category)} className="text-start">
                      <span className="block font-semibold hover:text-brand">{category.name}</span>
                      {category.description && <span className="line-clamp-1 text-[0.7rem] text-muted-foreground">{category.description}</span>}
                    </button>
                  </Td>
                  <Td><span dir="ltr" className="text-xs text-muted-foreground">{category.slug}</span></Td>
                  <Td>
                    {category.posts ? (
                      <Link href={`/admins/blog?category=${category.id}`} className="font-semibold hover:text-brand">{fa(category.posts)}</Link>
                    ) : (
                      <span className="text-muted-foreground">۰</span>
                    )}
                  </Td>
                  <Td>{fa(category.sortOrder)}</Td>
                  <Td><RowActions onEdit={() => openDialog(category)} onDelete={() => remove(category)} /></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="border-t"><Pagination page={page} pages={pages} total={total} /></div>
      </div>
      <CategoryDialog key={key} category={editing} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
