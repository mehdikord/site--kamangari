/** Skeleton while a panel page loads; the navigation around it stays in place. */
export default function Loading() {
  return (
    <div role="status" aria-label="در حال بارگذاری" className="animate-pulse space-y-4">
      <div className="h-7 w-40 rounded-lg bg-mist" />
      <div className="h-40 rounded-3xl bg-mist" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="h-28 rounded-2xl bg-mist" />
        <div className="h-28 rounded-2xl bg-mist" />
      </div>
    </div>
  );
}
