import { Tag } from "lucide-react";

/** Shown by Next.js while any page under app/ is loading. */
export default function Loading() {
  return (
    <main role="status" aria-live="polite" className="flex min-h-[70vh] flex-col items-center justify-center gap-6 px-4">
      <div className="relative grid size-28 place-items-center">
        <span aria-hidden="true" className="absolute inset-0 rounded-full bg-pink-soft/70 motion-safe:animate-ping [animation-duration:2s]" />
        <span aria-hidden="true" className="absolute inset-2 rounded-full bg-pink-light" />
        <Tag className="relative size-16 motion-safe:animate-spin [animation-duration:2.4s]" />
      </div>
      <div className="text-center">
        <p className="text-xl font-extrabold tracking-tight">
          Bech<span className="text-primary">edaw</span>
          <span className="text-secondary">.com</span>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">Finding the best pre-owned deals…</p>
      </div>
      <span className="sr-only">Loading</span>
    </main>
  );
}
