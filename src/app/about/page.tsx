import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Eye,
  Handshake,
  Leaf,
  Lock,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getSessionRole } from "@/lib/session-role";
import { shouldShowSellerCta } from "@/components/shared/navbar/nav-links";

export const metadata: Metadata = {
  title: "About | Bechedaw.com",
  description:
    "Bechedaw is a community marketplace giving pre-owned goods a second life — moderated listings, verified sellers and secure Stripe checkout.",
};

const values = [
  {
    icon: Handshake,
    title: "Community trust",
    description:
      "Buyers and sellers are neighbours first. Verified seller applications, moderated listings and order-tied reviews keep the marketplace honest.",
  },
  {
    icon: Leaf,
    title: "Second life for goods",
    description:
      "Every item sold on Bechedaw is one less thing in landfill and one more thing someone actually needs — good for wallets and the planet.",
  },
  {
    icon: Lock,
    title: "Safety by default",
    description:
      "Payments run through Stripe, admin accounts can't be registered publicly, and sensitive documents stay with admins.",
  },
  {
    icon: MessageSquareText,
    title: "Honest communication",
    description:
      "Reviews come from real orders, listings are described by their sellers, and our team answers questions through the contact page.",
  },
];

export default async function AboutPage() {
  // Sellers/admins don't get the "Become a Seller" marketing CTA here.
  const showSellerCta = shouldShowSellerCta(await getSessionRole());
  return (
    <main className="flex-1">
      {/* ---------- hero ---------- */}
      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -top-28 -right-24 size-72 rounded-full bg-pink-light" />
          <div className="absolute top-40 -left-24 size-52 rounded-full bg-secondary/10" />
        </div>

        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-pink-light px-4 py-1.5 text-sm font-semibold text-primary">
              <Sparkles className="size-4" aria-hidden="true" />
              About Bechedaw
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
              Second-Life Goods,{" "}
              <span className="bg-linear-to-r from-primary to-secondary bg-clip-text text-transparent">
                Built on Community Trust.
              </span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Bechedaw.com is a community buy &amp; sell marketplace for pre-owned goods. We give
              things a second life by connecting the people who no longer need them with the
              people who will — safely, simply and locally.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Button
                nativeButton={false}
                className="group h-12 gap-2 rounded-full px-8 text-base font-semibold"
                render={<Link href="/marketplace" />}
              >
                Browse Marketplace
                <ArrowRight
                  className="size-4 transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Button>
              {showSellerCta && (
                <Button
                  nativeButton={false}
                  variant="outline"
                  className="h-12 gap-2 rounded-full border-primary/40 px-8 text-base font-semibold text-primary hover:border-primary hover:bg-pink-light hover:text-primary"
                  render={<Link href="/become-seller" />}
                >
                  Become a Seller
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- mission ---------- */}
      <section aria-labelledby="mission-heading" className="bg-muted/40">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-14">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-pink-light px-4 py-1.5 text-sm font-semibold text-primary">
                Our mission
              </span>
              <h2
                id="mission-heading"
                className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl"
              >
                Less Waste, <span className="text-primary">More Value.</span>
              </h2>
            </div>
            <div className="space-y-4 text-[15px] leading-8 text-muted-foreground">
              <p>
                Most pre-owned goods never reach their second owner because trust is hard: buyers
                don&apos;t know who they&apos;re buying from, and sellers can&apos;t find serious
                buyers. Bechedaw removes that friction with a simple promise —{" "}
                <strong className="text-foreground">
                  every seller is reviewed, every listing is moderated, and every payment is
                  handled by Stripe.
                </strong>
              </p>
              <p>
                From a first-time seller clearing out a cupboard to a small shop moving
                refurbished stock, Bechedaw gives everyone a fair, transparent place to trade —
                and gives great stuff the second life it deserves.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- how it works ---------- */}
      <section aria-labelledby="about-how-heading" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="about-how-heading"
            className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl"
          >
            How Bechedaw <span className="text-primary">Works</span>
          </h2>
          <p className="mt-3 text-base text-muted-foreground">
            The same simple flow, whether you&apos;re buying or selling.
          </p>
        </div>

        <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Sparkles,
              title: "List",
              text: "Sellers publish an item with photos, a condition and a fair price.",
            },
            {
              icon: BadgeCheck,
              title: "Moderate",
              text: "A moderator approves each listing before buyers ever see it.",
            },
            {
              icon: Lock,
              title: "Buy securely",
              text: "Buyers check out through Stripe and track the order in their account.",
            },
            {
              icon: Handshake,
              title: "Deliver & review",
              text: "The item changes hands, the order is marked delivered, and honest reviews follow.",
            },
          ].map(({ icon: Icon, title, text }, i) => (
            <li
              key={title}
              className="relative flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow)]"
            >
              <span
                aria-hidden="true"
                className="absolute top-4 right-4 text-3xl font-extrabold text-pink-soft tabular-nums"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="flex size-11 items-center justify-center rounded-xl bg-pink-light text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="text-base font-bold text-foreground">{title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- values ---------- */}
      <section aria-labelledby="values-heading" className="bg-muted/40">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2
              id="values-heading"
              className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl"
            >
              What We <span className="text-primary">Stand For</span>
            </h2>
          </div>
          <ul className="mt-10 grid gap-5 sm:grid-cols-2">
            {values.map(({ icon: Icon, title, description }) => (
              <li
                key={title}
                className="flex gap-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow)]"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-pink-light text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-bold text-foreground">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- safety & moderation ---------- */}
      <section aria-labelledby="safety-heading" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:gap-12">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-pink-light px-4 py-1.5 text-sm font-semibold text-primary">
              <ShieldCheck className="size-4" aria-hidden="true" />
              Safety &amp; moderation
            </span>
            <h2
              id="safety-heading"
              className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl"
            >
              A Marketplace That <span className="text-primary">Watches Its Own Back</span>
            </h2>
            <ul className="mt-6 space-y-3.5 text-[15px] leading-7 text-muted-foreground">
              <li className="flex gap-3">
                <BadgeCheck className="mt-1 size-4 shrink-0 text-success" aria-hidden="true" />
                <span>
                  <strong className="text-foreground">Moderated listings</strong> — every listing
                  is reviewed by an admin before it goes live, and rejections come with a reason.
                </span>
              </li>
              <li className="flex gap-3">
                <ShieldCheck className="mt-1 size-4 shrink-0 text-success" aria-hidden="true" />
                <span>
                  <strong className="text-foreground">Verified sellers</strong> — seller
                  applications include business details and an ID document, reviewed by admins
                  only.
                </span>
              </li>
              <li className="flex gap-3">
                <Lock className="mt-1 size-4 shrink-0 text-success" aria-hidden="true" />
                <span>
                  <strong className="text-foreground">Secure payments</strong> — checkout is
                  handled by Stripe&apos;s hosted page; card details never touch Bechedaw.
                </span>
              </li>
              <li className="flex gap-3">
                <Eye className="mt-1 size-4 shrink-0 text-success" aria-hidden="true" />
                <span>
                  <strong className="text-foreground">Honest reviews</strong> — reviews are tied
                  to real orders, so ratings come from actual buyers.
                </span>
              </li>
            </ul>
          </div>

          <div className="flex flex-col items-start justify-center gap-5 rounded-2xl border border-primary/30 bg-pink-light p-6 sm:p-8">
            <h3 className="text-2xl font-extrabold tracking-tight text-foreground">
              Come see for yourself
            </h3>
            <p className="text-[15px] leading-7 text-muted-foreground">
              Browse what the community is buying and selling right now — or list your first item
              and give something a second life.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                nativeButton={false}
                className="group h-12 gap-2 rounded-full px-7 font-semibold"
                render={<Link href="/marketplace" />}
              >
                Browse Marketplace
                <ArrowRight
                  className="size-4 transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Button>
              <Button
                nativeButton={false}
                variant="outline"
                className="h-12 rounded-full border-primary/40 px-7 font-semibold text-primary hover:border-primary hover:bg-pink-light hover:text-primary"
                render={<Link href="/contact" />}
              >
                Contact us
              </Button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
