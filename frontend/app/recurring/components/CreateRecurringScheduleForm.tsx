"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Customer } from "../../lib/customers";
import { listInvoices, type InvoiceListItem } from "../../lib/invoiceList";
import { customerDisplayName } from "../../invoice/create/lib/customerPicker";
import { createRecurringSchedule, CreateRecurringScheduleRequest } from "../../lib/recurring";
import { RecordFormLayout, RecordFormSection } from "../../components/ui/WorkspaceRecordForm";
import { formatMoney } from "../../lib/format";

interface CreateRecurringScheduleFormProps {
  businessId: string;
  /** Null while loading, or if the list could not be loaded. */
  customers: Customer[] | null;
  customersError: string | null;
  onRetryCustomers: () => void;
  onSuccess?: () => void;
}

interface InvoiceLoad {
  customerId: string;
  items: InvoiceListItem[] | null;
  error: string | null;
}

/** Every invoice the customer has: the list is paged and any of them can be the one repeated. */
async function listCustomerInvoices(businessId: string, customerId: string): Promise<InvoiceListItem[]> {
  const items: InvoiceListItem[] = [];
  for (let page = 1; ; page++) {
    const result = await listInvoices({ page, pageSize: 100, customerId, businessId });
    items.push(...result.items);
    if (result.items.length === 0 || items.length >= result.totalCount) return items;
  }
}

// IG-325: "Custom" is not offered. The backend has no interval field and calculates Custom
// schedules as monthly (CalculateNextRunDate), so offering it would mislead users. The backend
// still accepts it for existing API clients and existing schedules.
const FREQUENCIES = ["Weekly", "Fortnightly", "Monthly", "Quarterly", "Annually"];

export function CreateRecurringScheduleForm({
  businessId,
  customers,
  customersError,
  onRetryCustomers,
  onSuccess,
}: CreateRecurringScheduleFormProps) {
  const [customerId, setCustomerId] = useState<string>("");
  const [invoiceTemplateId, setInvoiceTemplateId] = useState<string>("");
  const [frequency, setFrequency] = useState<string>("Monthly");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [autoSend, setAutoSend] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [invoiceLoad, setInvoiceLoad] = useState<InvoiceLoad | null>(null);
  const [invoiceAttempt, setInvoiceAttempt] = useState(0);

  // Only the chosen customer's invoices are offered: a generated invoice copies the customer
  // details printed on the one it repeats, so another customer's would carry the wrong details.
  useEffect(() => {
    if (!customerId) return;
    let cancelled = false;
    listCustomerInvoices(businessId, customerId).then(
      (items) => { if (!cancelled) setInvoiceLoad({ customerId, items, error: null }); },
      (err) => {
        if (!cancelled) {
          setInvoiceLoad({ customerId, items: null, error: err instanceof Error ? err.message : "Failed to load invoices." });
        }
      },
    );
    return () => { cancelled = true; };
  }, [businessId, customerId, invoiceAttempt]);

  const currentInvoices = invoiceLoad?.customerId === customerId ? invoiceLoad : null;
  const invoices = currentInvoices?.items ?? [];
  const billableCustomers = (customers ?? []).filter((customer) => !customer.isArchived);
  const invoicePrompt = !customerId
    ? "Select a customer first"
    : currentInvoices ? "Select an invoice template" : "Loading invoices…";

  const retryInvoices = () => {
    setInvoiceLoad(null);
    setInvoiceAttempt((attempt) => attempt + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!customerId || !invoiceTemplateId || !startDate) {
      setError("Please fill in all required fields.");
      return;
    }

    if (endDate && endDate <= startDate) {
      setError("End date must be after start date.");
      return;
    }

    try {
      setLoading(true);
      const request: CreateRecurringScheduleRequest = {
        customerId,
        invoiceTemplateId,
        frequency,
        startDate,
        endDate: endDate || undefined,
        autoSend,
      };

      await createRecurringSchedule(businessId, request);
      setSuccess(true);
      setCustomerId("");
      setInvoiceTemplateId("");
      setFrequency("Monthly");
      setStartDate("");
      setEndDate("");
      setAutoSend(false);

      if (onSuccess) {
        onSuccess();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create recurring schedule.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="record-edit-sheet">
      <RecordFormLayout kind="recurring">
        <RecordFormSection number="01" title="What to bill" description="Choose the customer and the invoice to repeat.">
          <div className="flex flex-col gap-4">
            <div className="brand-field">
              <label htmlFor="customer">
                Customer *
              </label>
              <select
                id="customer"
                value={customerId}
                onChange={(e) => {
                  setCustomerId(e.target.value);
                  setInvoiceTemplateId("");
                }}
                required
              >
                <option value="">{customers || customersError ? "Select a customer" : "Loading customers…"}</option>
                {billableCustomers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {customerDisplayName(c)}
                  </option>
                ))}
              </select>
              {customers && billableCustomers.length === 0 ? (
                <p className="text-sm text-muted">
                  No customers yet. <Link href="/customers/new" className="font-semibold underline">Add a customer</Link>
                </p>
              ) : null}
            </div>
            {customersError ? (
              <p role="alert" className="workspace-notice" data-kind="error">
                <span>{customersError}</span>
                <button type="button" onClick={onRetryCustomers} className="font-semibold underline">Retry</button>
              </p>
            ) : null}

            <div className="brand-field">
              <label htmlFor="template">
                Invoice Template *
              </label>
              <select
                id="template"
                value={invoiceTemplateId}
                onChange={(e) => setInvoiceTemplateId(e.target.value)}
                disabled={invoices.length === 0}
                required
              >
                <option value="">{invoicePrompt}</option>
                {invoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {`${inv.invoiceNumber} · ${formatMoney(inv.totalAmount, inv.currency)}`}
                  </option>
                ))}
              </select>
              {currentInvoices?.items?.length === 0 ? (
                <p className="text-sm text-muted">
                  This customer has no saved invoices yet. <Link href="/invoice/create" className="font-semibold underline">Create an invoice</Link>
                </p>
              ) : null}
            </div>
            {currentInvoices?.error ? (
              <p role="alert" className="workspace-notice" data-kind="error">
                <span>{currentInvoices.error}</span>
                <button type="button" onClick={retryInvoices} className="font-semibold underline">Retry</button>
              </p>
            ) : null}
          </div>
        </RecordFormSection>
        <RecordFormSection number="02" title="When to bill" description="Set how often it runs and whether to send it automatically.">
          <div className="flex flex-col gap-4">
            <div className="brand-field">
              <label htmlFor="frequency">
                Frequency *
              </label>
              <select
                id="frequency"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
              >
                {FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div className="brand-grid">
              <div className="brand-field">
                <label htmlFor="startDate">
                  Start Date *
                </label>
                <input
                  id="startDate"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </div>

              <div className="brand-field">
                <label htmlFor="endDate">
                  End Date (Optional)
                </label>
                <input
                  id="endDate"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="brand-check">
              <input
                id="autoSend"
                type="checkbox"
                checked={autoSend}
                onChange={(e) => setAutoSend(e.target.checked)}
              />
              <label htmlFor="autoSend" className="text-ink">
                Automatically send invoice when generated
              </label>
            </div>
          </div>
        </RecordFormSection>
        <div className="border-t border-border p-4 [&>p:first-child]:mt-0 [&>button]:mt-3 [&>button:only-child]:mt-0">
          {error && <p role="alert" className="workspace-notice" data-kind="error">{error}</p>}

          {success && (
            <p role="status" className="workspace-notice" data-kind="success">Recurring schedule created successfully!</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="workspace-button-primary min-h-11"
          >
            {loading ? "Creating..." : "Create Recurring Schedule"}
          </button>
        </div>
      </RecordFormLayout>
    </form>
  );
}
