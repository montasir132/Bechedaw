"use client";

/**
 * Confirmation dialog for destructive actions (delete, cancel, reject, block).
 * Destructive confirmations use HoldToConfirm: the user must press-and-hold
 * (pointer, or Enter/Space held on the keyboard) until the fill completes —
 * releasing early cancels. Non-destructive actions keep a plain click.
 */

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { HoldToConfirm } from "@/components/shared/motion-primitives";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  /** Disables both buttons while the action is in flight. */
  busy?: boolean;
  onConfirm: () => void;
}

export default function ConfirmDialog({
  open,
  onOpenChange,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  busy = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{message}</DialogDescription>
        </DialogHeader>
        {destructive ? (
          <p className="text-xs font-semibold text-muted-foreground">
            Press and hold the {confirmLabel.toLowerCase()} button (or hold Enter/Space on your keyboard) to confirm.
          </p>
        ) : null}
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </Button>
          {destructive ? (
            <HoldToConfirm
              onConfirm={onConfirm}
              disabled={busy}
              className="inline-flex h-8 items-center rounded-lg bg-danger px-3 text-sm font-medium text-white transition-colors hover:bg-danger/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
            >
              {busy ? "Working…" : confirmLabel}
            </HoldToConfirm>
          ) : (
            <Button variant="default" disabled={busy} onClick={onConfirm}>
              {busy ? "Working…" : confirmLabel}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
