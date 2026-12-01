"use client";

import { useState } from "react";
import { createCreditNote, CreateCreditNoteRequest } from "../../lib/creditNotes";
import { InvoiceListItem } from "../../lib/invoiceList";
import { RecordFormLayout, RecordFormSection } from "../../components/ui/WorkspaceRecordForm";
import { formatMoney } from "../../lib/format";

interface CreateCreditNoteFormProps {
  businessId: string;
  invoices: InvoiceListItem[];
  onSuccess?: () => void;
}

export function CreateCreditNoteForm({
  businessId,
  invoices,
  onSuccess,
}: CreateCreditNoteFormProps) {
  const [invoiceId, setInvoiceId] = useState<string>("");
  const [amount, setAmount] = useState<string>("");
  const [reason, setReason] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pendingConfirmation, setPendingConfirmation] = useState(false);

  const selectedInvoice = invoices.find((inv) => inv.id === invoiceId);
  const amountDue = selectedInvoice?.amountDue ?? 0;
  const invoiceTotal = selectedInvoice?.totalAmount ?? 0;
  const currency = selectedInvoice?.currency ?? "";
  const amountValue = parseFloat(amount) || 0;

  // IG-309 / IG-234 AC 3: two thresholds that mean different things. Above what is still
  // outstanding is allowed once the user confirms - crediting a paid invoice is a real case.
  // Above what the invoice was ever worth is refused outright, so a mistyped amount cannot become
  // a valid accounting document.
  const exceedsAmountDue = Boolean(selectedInvoice) && amountValue > amountDue;
  const exceedsInvoiceTotal = Boolean(selectedInvoice) && amountValue > invoiceTotal;

  const resetConfirmation = () => setPendingConfirmation(false);

  const submit = async (confirmedOverAmountDue: boolean) => {
    try {
      setLoading(true);
      const request: CreateCreditNoteRequest = {
        invoiceId,
        amount: amountValue,
        reason,
        notes: notes || undefined,
        confirmedOverAmountDue,
      };

      await createCreditNote(businessId, request);
      setSuccess(true);
      setPendingConfirmation(false);
      setInvoiceId("");
      setAmount("");
      setReason("");
      setNotes("");

      if (onSuccess) {
        onSuccess();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create credit note.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!invoiceId || !amount || !reason) {
      setError("Please fill in all required fields.");
      return;
    }

    if (amountValue <= 0) {
      setError("Credit amount must be greater than zero.");
      return;
    }

    if (exceedsInvoiceTotal) {
      setError(
        `Credit amount cannot exceed the invoice total of ${formatMoney(invoiceTotal, currency)}.`
      );
      return;
    }

    if (exceedsAmountDue) {
      // Ask rather than refuse, and state the actual numbers - a generic "are you sure" does not
      // tell the user what they are about to over-credit by.
      setPendingConfirmation(true);
      return;
    }

    await submit(false);
  };

  return (
    <form onSubmit={handleSubmit} className="record-edit-sheet">
      <RecordFormLayout kind="credit">
        <RecordFormSection number="01" title="What you are crediting" description="Pick the invoice you are crediting and how much to take off it.">
          <div className="flex flex-col gap-4">
            <div className="brand-field">
              <label htmlFor="invoice">
                Invoice *
              </label>
              <select
                id="invoice"
                value={invoiceId}
                onChange={(e) => {
                  setInvoiceId(e.target.value);
                  // Changing the invoice changes both thresholds, so a pending confirmation is no
                  // longer about the figures the user agreed to.
                  resetConfirmation();
                }}
                required
              >
                <option value="">Select an invoice</option>
                {invoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.status === "Cancelled"
                      ? `${inv.invoiceNumber} - Cancelled`
                      : `${inv.invoiceNumber} - Due: ${formatMoney(inv.amountDue, inv.currency)}`}
                  </option>
                ))}
              </select>
            </div>

            <div className="brand-field">
              <label htmlFor="amount">
                Credit Amount *
                {selectedInvoice && (
                  <span className="ml-2 text-sm font-normal text-muted">
                    ({selectedInvoice.status === "Cancelled" ? "" : `Outstanding: ${formatMoney(amountDue, currency)} · `}Invoice total: {formatMoney(invoiceTotal, currency)})
                  </span>
                )}
              </label>
              <input
                id="amount"
                type="number"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  resetConfirmation();
                }}
                aria-invalid={exceedsInvoiceTotal ? true : undefined}
                required
              />
              {exceedsInvoiceTotal ? (
                <p className="brand-error">
                  More than the invoice was worth. The most you can credit is {formatMoney(invoiceTotal, currency)}.
                </p>
              ) : exceedsAmountDue ? (
                <p className="text-sm font-semibold text-status-pending-fg">
                  More than the {formatMoney(amountDue, currency)} still outstanding. You will be asked to confirm.
                </p>
              ) : null}
            </div>
          </div>
        </RecordFormSection>
        <RecordFormSection number="02" title="Why you are crediting" description="Say why, so the credit note explains itself later.">
          <div className="flex flex-col gap-4">
            <div className="brand-field">
              <label htmlFor="reason">
                Reason *
              </label>
              <input
                id="reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., Duplicate invoice, Defective goods, Early payment discount"
                required
              />
            </div>

            <div className="brand-field">
              <label htmlFor="notes">
                Notes (Optional)
              </label>
              <textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
              />
            </div>
          </div>
        </RecordFormSection>
        <div className="border-t border-border p-4 [&>p:first-child]:mt-0 [&>button]:mt-3 [&>button:only-child]:mt-0">
          {error && <p role="alert" className="workspace-notice" data-kind="error">{error}</p>}

          {success && (
            <p role="status" className="workspace-notice" data-kind="success">Credit note created successfully!</p>
          )}

          {/* IG-309: states the actual figures rather than a generic "are you sure" - the user needs
              to see what they are over-crediting by before they agree to it. */}
          {pendingConfirmation && (
            <div role="alert" className="mt-3 rounded-xl border border-ink bg-yellow p-4 text-sm text-status-pending-fg">
              <p className="font-semibold">Credit more than is outstanding?</p>
              <p className="mt-1">
                This invoice has {formatMoney(amountDue, currency)} outstanding, and you are crediting{" "}
                {formatMoney(amountValue, currency)} — {formatMoney(amountValue - amountDue, currency)} more
                than is owed.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => void submit(true)}
                  disabled={loading}
                  className="workspace-button-primary"
                >
                  {loading ? "Creating..." : "Yes, credit this amount"}
                </button>
                <button
                  type="button"
                  onClick={resetConfirmation}
                  disabled={loading}
                  className="workspace-button-secondary"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || exceedsInvoiceTotal || pendingConfirmation}
            className="workspace-button-primary min-h-11"
          >
            {loading ? "Creating..." : "Create Credit Note"}
          </button>
        </div>
      </RecordFormLayout>
    </form>
  );
}
