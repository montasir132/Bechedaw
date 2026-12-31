"use client";

/**
 * Change password for the signed-in user (Better Auth
 * `authClient.changePassword`). Requires the current password, applies the
 * same policy as registration/reset (8-128 chars, upper + lower case) and
 * revokes all other sessions so a stolen session stops working.
 */

import { useEffect, useRef, useState } from "react";
import { KeyRound } from "lucide-react";
import { toast } from "@heroui/react";
import { authClient } from "@/lib/auth-client";
import { ProgressButton } from "@/components/shared/motion-primitives";

const inputClass =
  "w-full rounded-xl border border-border bg-card px-3.5 text-[15px] text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-muted/60 disabled:text-muted-foreground";

function policyError(password: string): string | null {
  if (password.length < 8 || password.length > 128) return "Password must be 8-128 characters long.";
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password))
    return "Password must include uppercase and lowercase letters.";
  return null;
}

interface AuthClientError {
  code?: string | null;
  message?: string | null;
}

export default function ChangePassword() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (savedTimer.current) clearTimeout(savedTimer.current);
    },
    []
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const errs: typeof errors = {};
    if (!current) errs.current = "Enter your current password.";
    const policy = policyError(next);
    if (policy) errs.next = policy;
    if (confirm !== next) errs.confirm = "Passwords do not match.";
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      const { error } = await authClient.changePassword({
        currentPassword: current,
        newPassword: next,
        revokeOtherSessions: true,
      });
      if (error) {
        const err = error as AuthClientError;
        const message = err.message ?? "";
        const code = err.code ?? "";
        if (code === "INVALID_PASSWORD" || /current password|invalid password/i.test(message)) {
          setErrors({ current: "Your current password is incorrect." });
        } else {
          setErrors({ form: message || "Couldn't change your password. Please try again." });
        }
        return;
      }
      toast.success("Password changed", { description: "Other sessions were signed out." });
      setCurrent("");
      setNext("");
      setConfirm("");
      setErrors({});
      setSaved(true);
      if (savedTimer.current) clearTimeout(savedTimer.current);
      savedTimer.current = setTimeout(() => setSaved(false), 1800);
    } catch {
      setErrors({ form: "Network error — check your connection and try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl border border-border bg-card p-6">
      <h2 className="flex items-center gap-2 text-base font-extrabold text-foreground">
        <KeyRound className="size-4 text-primary" aria-hidden="true" /> Change password
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Use at least 8 characters with uppercase and lowercase letters. Changing your password signs out your other
        devices. Forgot your current password? Sign out and use{" "}
        <span className="font-semibold text-foreground">Forgot password?</span> on the sign-in page.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <label className="block space-y-1.5">
          <span className="text-sm font-bold">Current password</span>
          <input
            type="password"
            value={current}
            onChange={(e) => {
              setCurrent(e.target.value);
              setErrors((p) => ({ ...p, current: undefined, form: undefined }));
            }}
            autoComplete="current-password"
            aria-invalid={errors.current ? true : undefined}
            className={`${inputClass} h-11`}
          />
          {errors.current ? <span className="block text-xs font-semibold text-danger">{errors.current}</span> : null}
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-bold">New password</span>
          <input
            type="password"
            value={next}
            onChange={(e) => {
              setNext(e.target.value);
              setErrors((p) => ({ ...p, next: undefined, form: undefined }));
            }}
            autoComplete="new-password"
            aria-invalid={errors.next ? true : undefined}
            className={`${inputClass} h-11`}
          />
          {errors.next ? <span className="block text-xs font-semibold text-danger">{errors.next}</span> : null}
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-bold">Confirm new password</span>
          <input
            type="password"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              setErrors((p) => ({ ...p, confirm: undefined, form: undefined }));
            }}
            autoComplete="new-password"
            aria-invalid={errors.confirm ? true : undefined}
            className={`${inputClass} h-11`}
          />
          {errors.confirm ? <span className="block text-xs font-semibold text-danger">{errors.confirm}</span> : null}
        </label>
      </div>

      {errors.form ? (
        <p role="alert" className="mt-4 rounded-xl border border-danger/40 bg-danger/5 px-3.5 py-2.5 text-sm font-semibold text-danger">
          {errors.form}
        </p>
      ) : null}

      <div className="mt-5">
        <ProgressButton
          type="submit"
          pending={saving}
          success={saved}
          pendingLabel="Updating…"
          successLabel="Password updated"
          className="h-11 rounded-xl bg-primary px-5 text-sm font-bold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-70"
        >
          Update password
        </ProgressButton>
      </div>
    </form>
  );
}
