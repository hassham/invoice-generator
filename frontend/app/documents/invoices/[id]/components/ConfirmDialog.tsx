"use client";

import { useEffect, useRef } from "react";

interface ConfirmDialogProps {
  title: string;
  body: string;
  confirmLabel: string;
  dismissLabel?: string;
  pending?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onDismiss: () => void;
}

/**
 * FSD section 52: "User confirms cancellation" - reused for Delete too (both are destructive,
 * one-way invoice actions). Mirrors AccountGateModal's established overlay/focus/Escape pattern
 * rather than introducing a different one.
 */
export function ConfirmDialog({ title, body, confirmLabel, dismissLabel = "Cancel", pending, error, onConfirm, onDismiss }: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialogRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onDismiss();
        return;
      }
      // IG-69: traps Tab/Shift+Tab within the dialog's own focusable elements - without this,
      // Tab from the last button escaped into the page content behind the overlay, which a
      // keyboard user can't see and shouldn't be able to reach while the dialog is open.
      if (event.key === "Tab") {
        const dialog = dialogRef.current;
        if (!dialog) {
          return;
        }
        const focusable = dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) {
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onDismiss]);

  return (
    <div className="brand-dialog-backdrop">
      <button type="button" aria-label="Close" onClick={onDismiss} className="fixed inset-0 cursor-default" tabIndex={-1} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-heading"
        tabIndex={-1}
        className="brand-dialog" data-size="sm"
      >
        <h2 id="confirm-dialog-heading" className="brand-dialog-title">
          {title}
        </h2>
        <p className="mt-2 text-sm text-muted">{body}</p>

        {error ? (
          <p role="alert" className="workspace-notice" data-kind="error">
            {error}
          </p>
        ) : null}

        <div className="brand-dialog-actions">
          <button
            type="button"
            onClick={onDismiss}
            disabled={pending}
            className="workspace-button-secondary"
          >
            {dismissLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className="workspace-button-danger" data-solid="true"
          >
            {pending ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
