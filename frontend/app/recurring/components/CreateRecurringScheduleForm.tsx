"use client";

import { useState } from "react";
import { createRecurringSchedule, CreateRecurringScheduleRequest } from "../../lib/recurring";
import { RecordFormLayout, RecordFormSection } from "../../components/ui/WorkspaceRecordForm";

interface Customer {
  id: string;
  name: string;
}

interface Invoice {
  id: string;
  invoiceNumber: string;
}

interface CreateRecurringScheduleFormProps {
  businessId: string;
  customers: Customer[];
  invoices: Invoice[];
  onSuccess?: () => void;
}

// IG-325: "Custom" is not offered. The backend has no interval field and calculates Custom
// schedules as monthly (CalculateNextRunDate), so offering it would mislead users. The backend
// still accepts it for existing API clients and existing schedules.
const FREQUENCIES = ["Weekly", "Fortnightly", "Monthly", "Quarterly", "Annually"];

export function CreateRecurringScheduleForm({
  businessId,
  customers,
  invoices,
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
                onChange={(e) => setCustomerId(e.target.value)}
                required
              >
                <option value="">Select a customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="brand-field">
              <label htmlFor="template">
                Invoice Template *
              </label>
              <select
                id="template"
                value={invoiceTemplateId}
                onChange={(e) => setInvoiceTemplateId(e.target.value)}
                required
              >
                <option value="">Select an invoice template</option>
                {invoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoiceNumber}
                  </option>
                ))}
              </select>
            </div>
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
