"use client";

/**
 * Confirmation dialog with a message textarea — used for reject flows
 * (listing / seller application) where the note is optional or required.
 */

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface MessageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  /** Label above the textarea. */
  label: string;
  placeholder?: string;
  /** When true the confirm button stays disabled until something is typed. */
  required?: boolean;
  confirmLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: (message: string) => void;
}

export default function MessageDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  placeholder,
  required = false,
  confirmLabel = "Confirm",
  destructive = false,
  busy = false,
  onConfirm,
}: MessageDialogProps) {
  const [text, setText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Fresh message every time the dialog opens. The reset is deferred past the
  // open commit (same tick as the focus timer) so no state is written
  // synchronously inside the effect body.
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      setText("");
      textareaRef.current?.focus();
    }, 50);
    return () => clearTimeout(t);
  }, [open]);

  const canSubmit = !required || text.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>

        <label className="block">
          <span className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
            {label}
            {required ? <span className="text-danger"> *</span> : <span> (optional)</span>}
          </span>
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder={placeholder}
            disabled={busy}
            className="mt-1.5 w-full resize-none rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-60"
          />
          <span className="mt-1 block text-right text-xs text-muted-foreground">{text.length}/500</span>
        </label>

        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            disabled={busy || !canSubmit}
            onClick={() => onConfirm(text.trim())}
          >
            {busy ? "Working…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
