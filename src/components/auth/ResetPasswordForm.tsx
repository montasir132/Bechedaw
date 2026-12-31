"use client";

/**
 * Reset password: POST /resetPassword with the one-time code an admin issued
 * after approving the recovery request. Validation mirrors the server policy
 * (8-128 chars, upper + lower case). On success the server revokes every
 * session, so the user signs in again with the new password.
 */

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { cn } from "cn";
import { ApiError } from "@/lib/menu-api";
import { resetPassword } from "@/lib/marketplace-api";
import FormInput from "./FormInput";
import PasswordInput from "./PasswordInput";
import { errorTextCls, fieldVariants, focusRingCls, staggerContainer } from "./auth-data";

interface ResetPasswordFormProps {
  /** Initial reset code from `?code=` / `?token=` (optional - can be pasted). */
  initialToken?: string;
}

function passwordPolicyError(password: string): string | null {
  if (password.length < 8 || password.length > 128) return "Password must be 8-128 characters long.";
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password))
    return "Password must include uppercase and lowercase letters.";
  return null;
}

export default function ResetPasswordForm({ initialToken = "" }: ResetPasswordFormProps) {
  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ token?: string; password?: string; confirm?: string; form?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const next: typeof errors = {};
    const code = token.trim();
    if (!code) next.token = "Enter the reset code you received from the admin.";
    const policy = passwordPolicyError(password);
    if (policy) next.password = policy;
    if (confirm !== password) next.confirm = "Passwords do not match.";
    setErrors(next);
    const first = (Object.keys(next) as (keyof typeof next)[])[0];
    if (first && first !== "form") {
      document.getElementById(`rp-${first}`)?.focus();
      return;
    }
    setSubmitting(true);
    try {
      await resetPassword({ token: code, newPassword: password, confirmPassword: confirm });
      setDone(true);
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) {
        setErrors({ form: "Too many attempts. Please wait a few minutes before trying again." });
      } else if (e instanceof ApiError && /expired|invalid|used|code/i.test(e.message)) {
        setErrors({ token: e.message, form: e.message });
      } else {
        setErrors({ form: e instanceof ApiError ? e.message : "Couldn't reset your password. Please try again." });
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <motion.div variants={staggerContainer} initial="hidden" animate="show" className="space-y-5" aria-live="polite">
        <motion.div variants={fieldVariants} className="flex flex-col items-start gap-2">
          <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-success/10 text-success">
            <CheckCircle2 className="size-6" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Password updated</h1>
        </motion.div>
        <motion.p variants={fieldVariants} className="text-sm leading-6 text-foreground/75">
          Your password has been changed and all previous sessions were signed out. Sign in with your new password.
        </motion.p>
        <motion.div variants={fieldVariants}>
          <Link
            href="/sign-in"
            className={cn(
              "flex h-12 w-full items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground transition-colors hover:bg-primary-hover",
              focusRingCls
            )}
          >
            Go to sign in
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
      aria-labelledby="rp-heading"
      className="space-y-5"
    >
      <motion.div variants={fieldVariants} className="space-y-1.5">
        <h1 id="rp-heading" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          Reset Password
        </h1>
        <p className="text-sm leading-6 text-foreground/70">
          Enter the single-use reset code you received after admin approval, then choose a new password.
        </p>
      </motion.div>

      <FormInput
        id="rp-token"
        name="token"
        label="Reset code"
        icon={KeyRound}
        autoComplete="one-time-code"
        required
        placeholder="Paste your reset code"
        value={token}
        onChange={(e) => {
          setToken(e.target.value);
          setErrors((prev) => ({ ...prev, token: undefined, form: undefined }));
        }}
        error={errors.token}
      />

      <PasswordInput
        id="rp-password"
        name="newPassword"
        label="New password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        value={password}
        onChange={(v) => {
          setPassword(v);
          setErrors((prev) => ({ ...prev, password: undefined, form: undefined }));
        }}
        error={errors.password}
      />

      <PasswordInput
        id="rp-confirm"
        name="confirmPassword"
        label="Confirm new password"
        autoComplete="new-password"
        placeholder="Re-enter your new password"
        showRequirements={false}
        value={confirm}
        onChange={(v) => {
          setConfirm(v);
          setErrors((prev) => ({ ...prev, confirm: undefined, form: undefined }));
        }}
        error={errors.confirm}
      />

      {errors.form ? (
        <p role="alert" className="rounded-xl border border-danger/40 bg-danger/5 px-3.5 py-2.5 text-sm font-semibold text-danger">
          {errors.form}
        </p>
      ) : null}

      <motion.div variants={fieldVariants} className="pt-1">
        <motion.button
          type="submit"
          disabled={submitting}
          whileHover={submitting ? undefined : { y: -2 }}
          whileTap={submitting ? undefined : { scale: 0.98 }}
          transition={{ type: "spring", stiffness: 400, damping: 26 }}
          className={cn(
            "flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-primary to-secondary px-4 text-sm font-bold text-white shadow-[0_12px_24px_-14px_var(--primary)] disabled:cursor-not-allowed disabled:opacity-70",
            focusRingCls
          )}
        >
          {submitting ? (
            <>
              <Loader2 className="size-4.5 animate-spin" aria-hidden="true" /> Resetting…
            </>
          ) : (
            "Reset password"
          )}
        </motion.button>
      </motion.div>

      {errors.form ? <p className={errorTextCls} role="alert">{errors.form}</p> : null}

      <motion.p variants={fieldVariants} className="text-center text-sm text-foreground/70">
        Need a code?{" "}
        <Link href="/forgot-password" className={cn("font-bold text-primary underline-offset-4 hover:underline", focusRingCls)}>
          Request a reset
        </Link>
        {" · "}
        <Link href="/sign-in" className={cn("font-bold text-primary underline-offset-4 hover:underline", focusRingCls)}>
          Sign In
        </Link>
      </motion.p>
    </motion.form>
  );
}
