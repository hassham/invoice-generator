"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { track } from "../../../../lib/analytics";

interface AccountGateModalProps {
  action: "download" | "print";
  onClose: () => void;
}

/**
 * IG-30 / FSD section 117: anonymous users can build and preview an invoice freely, but Download
 * PDF and Print are gated behind an account. The message is FSD section 117's exact copy (used
 * verbatim for both actions - the FSD presents one combined message for "Download PDF or Print",
 * not two variants), not a paraphrase. Preserving the current invoice data/template and
 * auto-resuming the pending action after sign-in is IG-31/IG-32's job, not this one - this
 * component only blocks and explains.
 */
export function AccountGateModal({ action, onClose }: AccountGateModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialogRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      // IG-69: traps Tab/Shift+Tab within the dialog's own focusable elements - without this,
      // Tab from the last link/button escaped into the page content behind the overlay, which a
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
  }, [onClose]);

  return (
    <div className="brand-dialog-backdrop">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="fixed inset-0 cursor-default"
        tabIndex={-1}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-gate-heading"
        tabIndex={-1}
        className="brand-dialog" data-size="sm"
      >
        <h2 id="account-gate-heading" className="brand-dialog-title">
          Create a free account to download and securely save your invoice.
        </h2>
        <div className="mt-6 flex flex-col gap-3">
          <Link
            href="/signup"
            onClick={() => track({ name: "anonymous_gate_conversion", properties: { action, method: "signup" } })}
            className="workspace-button-primary min-h-12"
          >
            Sign up
          </Link>
          <Link
            href="/login"
            onClick={() => track({ name: "anonymous_gate_conversion", properties: { action, method: "login" } })}
            className="workspace-button-secondary min-h-12"
          >
            Log in
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="workspace-link mt-1 min-h-10 text-sm"
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
