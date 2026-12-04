import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/admin/ui";

export default function AdminNotFound() {
  return (
    <div className="rounded-2xl border bg-white">
      <EmptyState icon={SearchX} title="مورد موردنظر پیدا نشد" text="ممکن است حذف شده باشد یا نشانی اشتباه باشد." action={<Button asChild variant="outline"><Link href="/admins">بازگشت به داشبورد</Link></Button>} />
    </div>
  );
}
