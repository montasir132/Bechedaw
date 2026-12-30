"use client";

/**
 * "How it works" — List → Moderate → Buy securely → Get paid.
 * Static copy; motion kept subtle and consistent with the other home sections.
 */

import { motion, type Variants } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { BadgeCheck, Camera, CreditCard, HandCoins } from "lucide-react";

const reveal: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } },
};

const card: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] } },
};

interface Step {
  icon: LucideIcon;
  title: string;
  description: string;
}

const steps: readonly Step[] = [
  {
    icon: Camera,
    title: "List your item",
    description:
      "Snap a few photos, add an honest description and a fair price — your listing is ready in minutes.",
  },
  {
    icon: BadgeCheck,
    title: "Get it moderated",
    description:
      "A moderator reviews every listing before it goes live, keeping the marketplace accurate and safe.",
  },
  {
    icon: CreditCard,
    title: "Buy securely",
    description:
      "Buyers check out through Stripe's hosted payment page, with the order tracked in their account.",
  },
  {
    icon: HandCoins,
    title: "Get paid",
    description:
      "Hand over or ship the item, mark the order delivered and watch your sale settle in your dashboard.",
  },
];

export default function HowItWorks() {
  return (
    <section aria-labelledby="how-heading" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <motion.div
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.1 } } }}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.4 }}
        className="mx-auto max-w-2xl text-center"
      >
        <motion.span
          variants={reveal}
          className="inline-flex items-center gap-2 rounded-full bg-pink-light px-4 py-1.5 text-sm font-semibold text-primary"
        >
          How it works
        </motion.span>
        <motion.h2
          id="how-heading"
          variants={reveal}
          className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl"
        >
          From Clutter to <span className="text-primary">Cash in Four Steps</span>
        </motion.h2>
        <motion.p variants={reveal} className="mt-3 text-base leading-relaxed text-muted-foreground">
          Whether you&apos;re decluttering or hunting for a bargain, the flow is simple and safe
          on both sides.
        </motion.p>
      </motion.div>

      <motion.ol
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.12 } } }}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.3 }}
        className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
      >
        {steps.map((step, i) => {
          const Icon = step.icon;
          return (
            <motion.li
              key={step.title}
              variants={card}
              className="relative flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow)]"
            >
              <span className="absolute top-4 right-4 text-3xl font-extrabold text-pink-soft tabular-nums" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="flex size-11 items-center justify-center rounded-xl bg-pink-light text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="text-base font-bold text-foreground">{step.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{step.description}</p>
            </motion.li>
          );
        })}
      </motion.ol>
    </section>
  );
}
