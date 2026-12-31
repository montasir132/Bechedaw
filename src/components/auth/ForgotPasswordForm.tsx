"use client";

/**
 * Forgot password request: POST /requestPasswordReset. No email provider is
 * configured, so recovery is admin-reviewed: the request is filed, an admin
 * verifies the requester's identity out-of-band and issues a one-time reset
 * code. The response is deliberately generic (no account enumeration).
 */

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowLeft, CheckCircle2, Loader2, Mail } from "lucide-react";
import { cn } from "cn";
import { ApiError } from "@/lib/menu-api";
import { requestPasswordReset } from "@/lib/marketplace-api";
import FormInput from "./FormInput";
import { errorTextCls, fieldVariants, focusRingCls, staggerContainer } from "./auth-data";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "submitting" | "sent">("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "submitting") return;
    const trimmed = email.trim().toLowerCase();
    if (!EMAIL_RE.test(trimmed)) {
      setError("Enter a valid email address.");
      document.getElementById("fp-email")?.focus();
      return;
    }
    setError(null);
    setStatus("submitting");
    try {
      const msg = await requestPasswordReset(trimmed);
      setMessage(
        msg ||
          "If an account exists for that email, a recovery request has been submitted for admin review."
      );
      setStatus("sent");
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) {
        setError("Too many requests. Please wait a few minutes before trying again.");
      } else {
        setError(e instanceof ApiError ? e.message : "Couldn't submit your request. Please try again.");
      }
      setStatus("idle");
    }
  }

  if (status === "sent") {
    return (
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="show"
        className="space-y-5"
        aria-live="polite"
      >
        <motion.div variants={fieldVariants} className="flex flex-col items-start gap-2">
          <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-success/10 text-success">
            <CheckCircle2 className="size-6" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Request received</h1>
        </motion.div>
        <motion.p variants={fieldVariants} className="text-sm leading-6 text-foreground/75">
          {message}
        </motion.p>
        <motion.ol
          variants={fieldVariants}
          className="space-y-2 rounded-2xl border border-border bg-card p-4 text-sm leading-6 text-muted-foreground"
        >
          <li>
            <span className="font-bold text-foreground">1.</span> An admin verifies your identity (for example by
            phone or in person).
          </li>
          <li>
            <span className="font-bold text-foreground">2.</span> Once approved you receive a single-use reset code,
            valid for 60 minutes.
          </li>
          <li>
            <span className="font-bold text-foreground">3.</span> Enter the code on the reset page to choose a new
            password.
          </li>
        </motion.ol>
        <motion.div variants={fieldVariants} className="flex flex-col gap-2 pt-1">
          <Link
            href="/reset-password"
            className={cn(
              "flex h-12 w-full items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground transition-colors hover:bg-primary-hover",
              focusRingCls
            )}
          >
            I have a reset code
          </Link>
          <Link
            href="/sign-in"
            className={cn(
              "flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm font-bold text-foreground transition-colors hover:bg-muted",
              focusRingCls
            )}
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Back to sign in
          </Link>
        </motion.div>
      </motion.div>
    );
  }

  return (
    <motion.form
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby="fp-heading"
      className="space-y-5"
    >
      <motion.div variants={fieldVariants} className="space-y-1.5">
        <h1 id="fp-heading" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          Forgot Password?
        </h1>
        <p className="text-sm leading-6 text-foreground/70">
          Enter your account email and we&apos;ll file a password recovery request for admin review.
        </p>
      </motion.div>

      <FormInput
        id="fp-email"
        name="email"
        label="Email"
        type="email"
        icon={Mail}
        autoComplete="email"
        inputMode="email"
        required
        placeholder="you@example.com"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          if (error) setError(null);
        }}
        error={error ?? undefined}
      />

      <motion.div variants={fieldVariants} className="pt-1">
        <motion.button
          type="submit"
          disabled={status === "submitting"}
          whileHover={status === "submitting" ? undefined : { y: -2 }}
          whileTap={status === "submitting" ? undefined : { scale: 0.98 }}
          transition={{ type: "spring", stiffness: 400, damping: 26 }}
          className={cn(
            "flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-primary to-secondary px-4 text-sm font-bold text-white shadow-[0_12px_24px_-14px_var(--primary)] disabled:cursor-not-allowed disabled:opacity-70",
            focusRingCls
          )}
        >
          {status === "submitting" ? (
            <>
              <Loader2 className="size-4.5 animate-spin" aria-hidden="true" /> Submitting…
            </>
          ) : (
            "Request password reset"
          )}
        </motion.button>
      </motion.div>

      {error ? (
        <p role="alert" className={errorTextCls}>
          {error}
        </p>
      ) : null}

      <motion.p variants={fieldVariants} className="text-center text-sm text-foreground/70">
        Remembered it?{" "}
        <Link href="/sign-in" className={cn("font-bold text-primary underline-offset-4 hover:underline", focusRingCls)}>
          Sign In
        </Link>
        {" · "}
        <Link href="/reset-password" className={cn("font-bold text-primary underline-offset-4 hover:underline", focusRingCls)}>
          I have a code
        </Link>
      </motion.p>
    </motion.form>
  );
}
