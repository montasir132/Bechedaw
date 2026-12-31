"use client";

/**
 * Sun/Moon theme toggle for the public navbar, mobile navbar and dashboard
 * navbar. The initial `.dark` class is applied before first paint by the
 * inline script in the root layout (localStorage `bechedaw-theme`, else the
 * system preference). This component reads that DOM state via
 * useSyncExternalStore (hydration-safe, like the dashboard sidebar), so the
 * icon is a placeholder until mounted and then matches the real theme.
 * Toggling uses a circular View Transitions reveal from the button when
 * available (skipped under `prefers-reduced-motion`), falling back to a
 * short fade.
 */

import { useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Moon, Sun } from "lucide-react";
import { cn } from "cn";

export const THEME_STORAGE_KEY = "bechedaw-theme";

type Theme = "light" | "dark";

function getThemeSnapshot(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function getServerThemeSnapshot(): Theme {
  return "light";
}

function subscribeTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    observer.disconnect();
    window.removeEventListener("storage", onStorage);
  };
}

const getMounted = () => true;
const getServerMounted = () => false;
const subscribeNoop = () => () => {};

function applyTheme(next: Theme) {
  document.documentElement.classList.toggle("dark", next === "dark");
  document.documentElement.style.colorScheme = next;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    /* storage unavailable — theme still applies for this page */
  }
}

interface ThemeToggleProps {
  className?: string;
}

export default function ThemeToggle({ className }: ThemeToggleProps) {
  const reduced = useReducedMotion();
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);
  const mounted = useSyncExternalStore(subscribeNoop, getMounted, getServerMounted);

  function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    const next: Theme = theme === "dark" ? "light" : "dark";
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => unknown;
    };
    if (!reduced && typeof doc.startViewTransition === "function") {
      const root = document.documentElement;
      root.style.setProperty("--theme-x", `${event.clientX}px`);
      root.style.setProperty("--theme-y", `${event.clientY}px`);
      doc.startViewTransition(() => applyTheme(next));
      return;
    }
    if (!reduced) {
      const root = document.documentElement;
      root.classList.add("theme-anim");
      applyTheme(next);
      window.setTimeout(() => root.classList.remove("theme-anim"), 320);
    } else {
      applyTheme(next);
    }
  }

  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={mounted ? isDark : undefined}
      aria-label={mounted ? (isDark ? "Switch to light mode" : "Switch to dark mode") : "Toggle theme"}
      title={mounted ? (isDark ? "Light mode" : "Dark mode") : "Theme"}
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-[12px] border border-border bg-card text-foreground transition-colors hover:bg-pink-light hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        className
      )}
    >
      {mounted ? (
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={theme}
            className="inline-flex"
            initial={reduced ? { opacity: 0 } : { rotate: -70, opacity: 0, scale: 0.6 }}
            animate={reduced ? { opacity: 1 } : { rotate: 0, opacity: 1, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { rotate: 70, opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            aria-hidden="true"
          >
            {isDark ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </motion.span>
        </AnimatePresence>
      ) : (
        <span className="inline-flex opacity-0" aria-hidden="true">
          <Moon className="size-5" />
        </span>
      )}
      <span className="sr-only">{mounted ? (isDark ? "Light mode" : "Dark mode") : "Theme"}</span>
    </button>
  );
}
