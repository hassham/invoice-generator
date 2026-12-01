"use client";

import { useEffect, useState } from "react";
import { createReceipt } from "../../lib/receipts";
import { listPayments, paymentMethodLabel, Payment } from "../../lib/payments";
import { InvoiceListItem } from "../../lib/invoiceList";
import { RecordFormLayout, RecordFormSection } from "../../components/ui/WorkspaceRecordForm";
import { formatDate, formatMoney } from "../../lib/format";

interface CreateReceiptFormProps {
  businessId: string;
  invoices: InvoiceListItem[];
  onSuccess?: () => void;
}

export function CreateReceiptForm({ businessId, invoices, onSuccess }: CreateReceiptFormProps) {
  const [invoiceId, setInvoiceId] = useState<string>("");
  const [paymentId, setPaymentId] = useState<string>("");
  const [payments, setPayments] = useState<Payment[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const selectedInvoice = invoices.find((inv) => inv.id === invoiceId);

  useEffect(() => {
    if (!invoiceId) return;

    let cancelled = false;

    const loadPayments = async () => {
      try {
        setPaymentsLoading(true);
        setError(null);
        const data = await listPayments(invoiceId);
        if (!cancelled) {
          setPayments(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load payments.");
          setPayments([]);
        }
      } finally {
        if (!cancelled) {
          setPaymentsLoading(false);
        }
      }
    };

    loadPayments();

    return () => {
      cancelled = true;
    };
  }, [invoiceId]);

  const handleInvoiceChange = (value: string) => {
    setInvoiceId(value);
    setPaymentId("");
    setPayments([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!paymentId) {
      setError("Please select a payment to receipt.");
      return;
    }

    try {
      setLoading(true);
      await createReceipt(businessId, { paymentId });
      setSuccess(true);
      setInvoiceId("");
      setPaymentId("");
      setPayments([]);

      if (onSuccess) {
        onSuccess();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create receipt.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="record-edit-sheet">
      <RecordFormLayout kind="receipt">
        <RecordFormSection number="01" title="Choose the payment" description="A receipt is issued against a payment you have already recorded.">
          <div className="flex flex-col gap-4">
            <div className="brand-field">
              <label htmlFor="invoice">
                Invoice *
              </label>
              <select
                id="invoice"
                value={invoiceId}
                onChange={(e) => handleInvoiceChange(e.target.value)}
                required
              >
                <option value="">Select an invoice</option>
                {invoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoiceNumber}
                  </option>
                ))}
              </select>
            </div>

            <div className="brand-field">
              <label htmlFor="payment">
                Payment *
              </label>
              <select
                id="payment"
                value={paymentId}
                onChange={(e) => setPaymentId(e.target.value)}
                disabled={!invoiceId || paymentsLoading || payments.length === 0}
                required
              >
                <option value="">
                  {!invoiceId
                    ? "Select an invoice first"
                    : paymentsLoading
                      ? "Loading payments..."
                      : payments.length === 0
                        ? "No payments recorded on this invoice"
                        : "Select a payment"}
                </option>
                {payments.map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatDate(p.paymentDate)} - {formatMoney(p.amount, selectedInvoice?.currency ?? "")} ({paymentMethodLabel(p.paymentMethod)})
                  </option>
                ))}
              </select>
              <p className="brand-help">
                The receipt records the payment exactly as it was banked - amount, date and method come
                from the payment itself.
              </p>
            </div>
          </div>
        </RecordFormSection>
        <div className="border-t border-border p-4 [&>p:first-child]:mt-0 [&>button]:mt-3 [&>button:only-child]:mt-0">
          {error && <p role="alert" className="workspace-notice" data-kind="error">{error}</p>}

          {success && (
            <p role="status" className="workspace-notice" data-kind="success">Receipt created successfully!</p>
          )}

          <button
            type="submit"
            disabled={loading || !paymentId}
            className="workspace-button-primary min-h-11"
          >
            {loading ? "Creating..." : "Create Receipt"}
          </button>
        </div>
      </RecordFormLayout>
    </form>
  );
}
