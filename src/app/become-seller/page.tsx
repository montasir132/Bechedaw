import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  ClipboardCheck,
  FileText,
  SearchCheck,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Become a Seller | Bechedaw.com",
  description:
    "Sell your pre-owned goods on Bechedaw — apply with your business details and ID, get approved by our admins, and start listing.",
};

const benefits = [
  {
    icon: Users,
    title: "Reach real local buyers",
    description:
      "Your listings appear in a moderated marketplace full of shoppers looking for pre-owned deals — with search, filters and categories built in.",
  },
  {
    icon: ShieldCheck,
    title: "A marketplace buyers trust",
    description:
      "Because every seller is vetted and every listing is reviewed, buyers spend less time worrying and more time buying.",
  },
  {
    icon: Banknote,
    title: "Get paid through Stripe",
    description:
      "Checkout runs on Stripe's hosted payment page and orders show up in your dashboard, so you always know what's sold and what's pending.",
  },
  {
    icon: BadgeCheck,
    title: "Build a seller reputation",
    description:
      "Honest reviews from verified purchases and a visible seller status help great sellers stand out.",
  },
];

const steps = [
  {
    icon: UserPlus,
    title: "Create your account",
    description: "Sign up as a buyer first — it takes a minute and there's no public admin registration.",
  },
  {
    icon: FileText,
    title: "Submit your application",
    description:
      "Fill in your business name and description, and attach your NID or another ID document for verification.",
  },
  {
    icon: SearchCheck,
    title: "Admin review",
    description:
      "Our admins review every application and ID document by hand. You'll see the decision — approved or rejected — on your application page.",
  },
  {
    icon: ClipboardCheck,
    title: "Start selling",
    description:
      "Once approved you get the seller role: create listings, manage orders and track your sales from your dashboard.",
  },
];

const requirements = [
  "Business information: a business (or trading) name and a short description of what you sell.",
  "An identity document (NID or equivalent) — collected for verification and visible only to admins.",
  "Accurate listings: honest titles, descriptions, prices and photos of the actual item.",
  "Good standing: no suspended or banned accounts, and no repeated listing rejections.",
];

export default function BecomeSellerPage() {
  return (
    <main className="flex-1">
      {/* ---------- hero ---------- */}
      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -top-24 -right-20 size-64 rounded-full bg-pink-light" />
          <div className="absolute top-32 -left-24 size-48 rounded-full bg-secondary/10" />
        </div>

        <div className="mx-auto max-w-4xl px-4 py-14 text-center sm:px-6 lg:px-8 lg:py-20">
          <span className="inline-flex items-center gap-2 rounded-full bg-pink-light px-4 py-1.5 text-sm font-semibold text-primary">
            Sell on Bechedaw
          </span>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            Turn What You No Longer Need{" "}
            <span className="bg-linear-to-r from-primary to-secondary bg-clip-text text-transparent">
              Into Income.
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Bechedaw connects your pre-owned goods with buyers in your community. Apply once,
            get approved by our team, and start listing items in minutes.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Button
              nativeButton={false}
              className="group h-12 gap-2 rounded-full px-8 text-base font-semibold"
              render={<Link href="/sign-in?next=/dashboard/application" />}
            >
              Apply to Become a Seller
              <ArrowRight
                className="size-4 transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Button>
            <Button
              nativeButton={false}
              variant="outline"
              className="h-12 gap-2 rounded-full border-primary/40 px-8 text-base font-semibold text-primary hover:border-primary hover:bg-pink-light hover:text-primary"
              render={<Link href="/sign-up" />}
            >
              Create an Account
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Already a seller?{" "}
            <Link href="/sign-in?next=/dashboard" className="font-bold text-primary hover:underline">
              Sign in
            </Link>{" "}
            to manage your listings.
          </p>
        </div>
      </section>

      {/* ---------- why sell ---------- */}
      <section aria-labelledby="why-sell-heading" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="why-sell-heading" className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Why Sell on <span className="text-primary">Bechedaw</span>
          </h2>
          <p className="mt-3 text-base text-muted-foreground">
            A community marketplace built for second-life goods — with the trust signals buyers
            need to click &quot;Buy&quot;.
          </p>
        </div>

        <ul className="mt-10 grid gap-5 sm:grid-cols-2">
          {benefits.map(({ icon: Icon, title, description }) => (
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
      </section>

      {/* ---------- approval process ---------- */}
      <section aria-labelledby="process-heading" className="bg-muted/40">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-pink-light px-4 py-1.5 text-sm font-semibold text-primary">
              Approval process
            </span>
            <h2
              id="process-heading"
              className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl"
            >
              From Application to <span className="text-primary">Approved Seller</span>
            </h2>
            <p className="mt-3 text-base text-muted-foreground">
              Every seller goes through the same review — it&apos;s what keeps the marketplace
              safe for buyers.
            </p>
          </div>

          <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, i) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.title}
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
                  <h3 className="text-base font-bold text-foreground">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{step.description}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* ---------- requirements + CTA ---------- */}
      <section aria-labelledby="requirements-heading" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow)] sm:p-8">
            <h2 id="requirements-heading" className="text-2xl font-extrabold tracking-tight text-foreground">
              What you&apos;ll need
            </h2>
            <ul className="mt-4 space-y-3">
              {requirements.map((item) => (
                <li key={item} className="flex gap-3 text-[15px] leading-7 text-muted-foreground">
                  <BadgeCheck className="mt-1 size-4 shrink-0 text-success" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="mt-5 flex gap-2.5 rounded-xl border border-warning/40 bg-warning/10 p-3.5 text-sm">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
              <span>
                Your ID document is used <strong>only</strong> for admin verification of your
                seller application — it is never shown publicly.
              </span>
            </p>
          </div>

          <div className="flex flex-col items-start justify-center gap-5 rounded-2xl border border-primary/30 bg-pink-light p-6 sm:p-8">
            <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Ready to start selling?
            </h2>
            <p className="text-[15px] leading-7 text-muted-foreground">
              The application form lives in your dashboard. Sign in (or create an account), submit
              your business details and ID, and our team takes it from there.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                nativeButton={false}
                className="group h-12 gap-2 rounded-full px-7 font-semibold"
                render={<Link href="/sign-in?next=/dashboard/application" />}
              >
                Apply now
                <ArrowRight
                  className="size-4 transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Button>
              <Button
                nativeButton={false}
                variant="outline"
                className="h-12 rounded-full border-primary/40 px-7 font-semibold text-primary hover:border-primary hover:bg-pink-light hover:text-primary"
                render={<Link href="/marketplace" />}
              >
                Browse the marketplace
              </Button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
