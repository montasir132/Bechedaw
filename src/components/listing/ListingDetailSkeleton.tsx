/** Loading skeleton for /listing/[id] (used by loading.tsx). */

export default function ListingDetailSkeleton() {
  return (
    <div
      className="mx-auto max-w-6xl animate-pulse space-y-8 px-4 py-10 sm:px-6 lg:px-8"
      role="status"
      aria-label="Loading listing"
    >
      <div className="h-4 w-40 rounded bg-muted" />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <div className="aspect-[4/3] w-full rounded-2xl bg-muted" />
          <div className="flex gap-2.5">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="size-16 rounded-xl bg-muted sm:size-20" />
            ))}
          </div>
        </div>
        <div className="space-y-4">
          <div className="flex gap-2">
            <div className="h-6 w-20 rounded-full bg-muted" />
            <div className="h-6 w-24 rounded-full bg-muted" />
          </div>
          <div className="h-9 w-3/4 rounded bg-muted" />
          <div className="h-10 w-40 rounded bg-muted" />
          <div className="h-4 w-52 rounded bg-muted" />
          <div className="h-28 w-full rounded-2xl bg-muted" />
          <div className="h-12 w-full rounded-xl bg-muted" />
        </div>
      </div>
      <div className="space-y-3">
        <div className="h-7 w-48 rounded bg-muted" />
        <div className="h-4 w-full rounded bg-muted" />
        <div className="h-4 w-5/6 rounded bg-muted" />
        <div className="h-4 w-2/3 rounded bg-muted" />
      </div>
    </div>
  );
}
