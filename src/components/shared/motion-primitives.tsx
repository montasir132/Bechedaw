"use client";

/**
 * Phase 11 animation primitives (motion/react, `prefers-reduced-motion`
 * aware — every effect short-circuits when the user prefers reduced motion,
 * and Magnetic/Velocity require a fine pointer so touch is unaffected):
 * 1. SearchExpand      — used by the dashboard navbar search (width on focus)
 * 2. SkeletonHandoff   — skeleton → content cross-fade (SellerReviews)
 * 3. TabPillGlide      — GlidingPill for segmented controls (analytics range)
 * 4. ToggleSquash      — Squash whileTap on toggle controls (sidebar toggle)
 * 5. OriginAwareMenu   — popups scale from their trigger corner (UserDropdown)
 * 6. MagneticButton    — Magnetic wrapper for primary CTAs (Buy Now)
 * 7. ButtonToProgress  — ProgressButton (label → spinner → success)
 * 8. VelocityTilt      — TiltCard (pointer-velocity card tilt, ListingCard)
 * 9. HoldToConfirm     — press-and-hold confirm (ConfirmDialog destructive)
 * 10. LiquidHeart      — LiquidHeart wishlist heart (ListingActions)
 */

import { useRef, useState, type ReactNode, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { Check, Heart, Loader2 } from "lucide-react";
import { cn } from "cn";

/* ------------------------------------------------------------------ */
/* 6. Magnetic button wrapper (fine-pointer only)                      */
/* ------------------------------------------------------------------ */

export function Magnetic({ children, className, strength = 0.22, max = 7 }: { children: ReactNode; className?: string; strength?: number; max?: number }) {
  const reduced = useReducedMotion();
  const x = useSpring(useMotionValue(0), { stiffness: 260, damping: 18, mass: 0.4 });
  const y = useSpring(useMotionValue(0), { stiffness: 260, damping: 18, mass: 0.4 });

  function onMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (reduced || !window.matchMedia("(pointer: fine)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    x.set(Math.max(-max, Math.min(max, dx * strength)));
    y.set(Math.max(-max, Math.min(max, dy * strength)));
  }
  function onLeave() {
    x.set(0);
    y.set(0);
  }

  return (
    <motion.div className={className} style={{ x, y }} onPointerMove={onMove} onPointerLeave={onLeave}>
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* 8. Velocity tilt card                                               */
/* ------------------------------------------------------------------ */

/** Subtle 3D tilt whose magnitude follows pointer velocity (clamped). */
export function VelocityTilt({ children, className, maxDeg = 4 }: { children: ReactNode; className?: string; maxDeg?: number }) {
  const reduced = useReducedMotion();
  const rotateX = useSpring(useMotionValue(0), { stiffness: 320, damping: 22 });
  const rotateY = useSpring(useMotionValue(0), { stiffness: 320, damping: 22 });
  const last = useRef<{ x: number; y: number; t: number } | null>(null);

  function onMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (reduced || !window.matchMedia("(pointer: fine)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / Math.max(1, r.width) - 0.5;
    const py = (e.clientY - r.top) / Math.max(1, r.height) - 0.5;
    const now = performance.now();
    const prev = last.current;
    let velocity = 0.35; // gentle baseline even for slow movement
    if (prev && now > prev.t) {
      velocity = Math.min(1, (Math.abs(e.clientX - prev.x) + Math.abs(e.clientY - prev.y)) / Math.max(1, now - prev.t) / 1.6);
    }
    last.current = { x: e.clientX, y: e.clientY, t: now };
    rotateY.set(px * 2 * maxDeg * (0.35 + velocity * 0.65));
    rotateX.set(-py * 2 * maxDeg * (0.35 + velocity * 0.65));
  }
  function onLeave() {
    last.current = null;
    rotateX.set(0);
    rotateY.set(0);
  }

  return (
    <motion.div
      className={className}
      style={{ rotateX, rotateY, transformPerspective: 900, transformStyle: "preserve-3d" }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* 10. Liquid heart                                                    */
/* ------------------------------------------------------------------ */

/** Heart that "fills like liquid": ripple ring + squash-bounce on add. */
export function LiquidHeart({ active, className }: { active: boolean; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <span className={cn("relative inline-flex items-center justify-center", className)} aria-hidden="true">
      {active && !reduced ? (
        <motion.span
          key="ripple"
          initial={{ scale: 0.55, opacity: 0.55 }}
          animate={{ scale: 1.8, opacity: 0 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
          className="absolute inset-0 rounded-full bg-danger/35"
        />
      ) : null}
      <motion.span
        className="inline-flex"
        animate={
          reduced
            ? undefined
            : active
              ? { scale: [1, 1.4, 0.82, 1.14, 1], rotate: [0, -6, 4, 0] }
              : { scale: [1, 0.88, 1] }
        }
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <Heart className={cn("size-4", active && "fill-current")} aria-hidden="true" />
      </motion.span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Toggle squash                                                    */
/* ------------------------------------------------------------------ */

/** Wraps a toggle's icon: subtle squash-and-stretch while pressed. */
export function SquashToggle({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.span
      className="inline-flex"
      whileTap={reduced ? undefined : { scaleX: 1.22, scaleY: 0.78 }}
      transition={{ type: "spring", stiffness: 480, damping: 16 }}
    >
      {children}
    </motion.span>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Tab pill glide                                                   */
/* ------------------------------------------------------------------ */

/** Absolutely-positioned active pill that glides between segmented tabs. */
export function GlidingPill({ id, className }: { id: string; className?: string }) {
  const reduced = useReducedMotion();
  if (reduced) return <span className={cn("absolute inset-0 rounded-lg bg-primary", className)} aria-hidden="true" />;
  return (
    <motion.span
      layoutId={id}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      className={cn("absolute inset-0 rounded-lg bg-primary", className)}
      aria-hidden="true"
    />
  );
}

/* ------------------------------------------------------------------ */
/* 2. Skeleton handoff                                                 */
/* ------------------------------------------------------------------ */

/** Cross-fades a skeleton into real content without layout flash. */
export function SkeletonHandoff({
  loading,
  skeleton,
  children,
  label = "Loading",
}: {
  loading: boolean;
  skeleton: ReactNode;
  children: ReactNode;
  label?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      {loading ? (
        <motion.div
          key="skeleton"
          role="status"
          aria-label={label}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={{ duration: 0.18 }}
        >
          {skeleton}
        </motion.div>
      ) : (
        <motion.div
          key="content"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ */
/* 7. Button → progress                                                */
/* ------------------------------------------------------------------ */

interface ProgressButtonProps {
  pending?: boolean;
  /** Show a brief success check (caller clears it after ~1.2s). */
  success?: boolean;
  pendingLabel?: string;
  successLabel?: string;
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
  onClick?: () => void;
  children: ReactNode;
}

/** Button that morphs label → spinner bar (pending) → check (success). */
export function ProgressButton({
  pending = false,
  success = false,
  pendingLabel = "Working…",
  successLabel = "Done",
  type = "button",
  disabled = false,
  className,
  onClick,
  children,
}: ProgressButtonProps) {
  const reduced = useReducedMotion();
  const busy = pending || disabled;
  return (
    <motion.button
      type={type}
      disabled={busy || success}
      onClick={onClick}
      aria-busy={pending || undefined}
      whileTap={reduced || busy ? undefined : { scale: 0.97 }}
      transition={{ type: "spring", stiffness: 420, damping: 24 }}
      className={cn("relative inline-flex min-w-36 items-center justify-center gap-2 overflow-hidden", className)}
    >
      <AnimatePresence mode="wait" initial={false}>
        {success ? (
          <motion.span
            key="success"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="inline-flex items-center gap-2"
          >
            <Check className="size-4" aria-hidden="true" /> {successLabel}
          </motion.span>
        ) : pending ? (
          <motion.span
            key="pending"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="inline-flex items-center gap-2"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden="true" /> {pendingLabel}
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {children}
          </motion.span>
        )}
      </AnimatePresence>
      {pending && !reduced ? (
        <motion.span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-0.5 bg-white/80"
          initial={{ x: "-100%" }}
          animate={{ x: "100%" }}
          transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
        />
      ) : null}
    </motion.button>
  );
}

/* ------------------------------------------------------------------ */
/* 9. Hold to confirm                                                  */
/* ------------------------------------------------------------------ */

interface HoldToConfirmProps {
  onConfirm: () => void;
  disabled?: boolean;
  holdMs?: number;
  className?: string;
  children: ReactNode;
}

/**
 * Destructive-action button that only fires after a deliberate press-and-hold
 * (pointer or holding Enter/Space when keyboard-focused). Releasing early
 * cancels — a fill bar shows progress. Keyboard users get the same hold
 * gesture instead of a plain Enter-click.
 */
export function HoldToConfirm({ onConfirm, disabled = false, holdMs = 900, className, children }: HoldToConfirmProps) {
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);
  const firedRef = useRef(false);

  function stopRaf() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    startRef.current = null;
  }

  function start() {
    if (disabled || firedRef.current) return;
    firedRef.current = false;
    startRef.current = performance.now();
    const tick = (now: number) => {
      if (startRef.current === null) return;
      const p = Math.min(1, (now - startRef.current) / holdMs);
      setProgress(p);
      if (p >= 1) {
        firedRef.current = true;
        stopRaf();
        setProgress(0);
        onConfirm();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  function cancel() {
    stopRaf();
    setProgress(0);
  }

  return (
    <button
      type="button"
      disabled={disabled}
      aria-describedby={undefined}
      title="Press and hold to confirm"
      className={cn("relative overflow-hidden transition-opacity disabled:cursor-not-allowed disabled:opacity-50", className)}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        start();
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onPointerLeave={cancel}
      onKeyDown={(e) => {
        if (e.repeat) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          cancel();
        }
      }}
      onBlur={cancel}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 bg-white/30"
        style={{ width: `${Math.round(progress * 100)}%` }}
      />
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  );
}
