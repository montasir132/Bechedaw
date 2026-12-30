import ListingDetailSkeleton from "@/components/listing/ListingDetailSkeleton";

/** Shown while /listing/[id] streams its server-rendered data. */
export default function Loading() {
  return (
    <main className="flex-1">
      <ListingDetailSkeleton />
    </main>
  );
}
