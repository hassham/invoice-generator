"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { LineItemsSection } from "../../../../invoice/create/components/LineItemsSection";
import { customerDisplayName } from "../../../../invoice/create/lib/customerPicker";
import { CURRENCY_OPTIONS } from "../../../../invoice/create/lib/fields";
import {
  cloneLineItem,
  hasAnyLineItemError,
  validateLineItems,
  type LineItem,
  type LineItemErrors,
} from "../../../../invoice/create/lib/lineItems";
import { getBusinessProfile } from "../../../../lib/business";
import { listCustomers, type Customer } from "../../../../lib/customers";
import { createPurchaseOrder } from "../../../../lib/purchaseOrders";
import {
  buildCreatePurchaseOrderRequest,
  computePurchaseOrderDraftTotals,
  createEmptyPurchaseOrderDraft,
  hasAnyPurchaseOrderDraftError,
  newPurchaseOrderLineItem,
  todayIsoDate,
  validatePurchaseOrderDraft,
  type PurchaseOrderDraft,
  type PurchaseOrderDraftErrors,
} from "../lib/purchaseOrderDraft";
import { WorkspaceHeading, WorkspaceState } from "../../../../components/ui/WorkspaceCollection";
import { RecordFormLayout, RecordFormSection } from "../../../../components/ui/WorkspaceRecordForm";

function formatCurrency(amount: number, currency: string): string {
  return `${currency} ${amount.toFixed(2)}`;
}

/**
 * IG-307: closes IG-236's User Story - until this existed a purchase order could only be created by
 * POSTing to the API. Structured like CreateEstimateEditor (IG-220): an authenticated-only create
 * flow reusing the shared line item components rather than CreateInvoiceEditor, which is coupled to
 * anonymous drafts, localStorage auto-save and the account gate, none of which apply here.
 *
 * Templates are deliberately left out: CreatePurchaseOrderCommand accepts a TemplateId, but
 * IG-307's scope stops at the fields listed on the issue, and the PO PDF already renders through
 * the shared document engine (IG-306) without one.
 */
export function CreatePurchaseOrderForm() {
  const router = useRouter();
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [defaultTaxRate, setDefaultTaxRate] = useState(0);
  const [suppliers, setSuppliers] = useState<Customer[]>([]);
  const [draft, setDraft] = useState<PurchaseOrderDraft | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draftErrors, setDraftErrors] = useState<PurchaseOrderDraftErrors>({});
  const [lineItemErrors, setLineItemErrors] = useState<Record<string, LineItemErrors>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Unlike the estimate editor, a failed customer fetch is fatal rather than cosmetic: the
    // backend requires a real SupplierId, so an empty list means the form cannot be submitted at
    // all and the user deserves to be told why.
    Promise.all([getBusinessProfile(), listCustomers()])
      .then(([profile, customers]) => {
        if (cancelled) {
          return;
        }
        setBusinessId(profile.id);
        setDefaultTaxRate(profile.defaultTaxRate);
        setSuppliers(customers);
        setDraft(
          createEmptyPurchaseOrderDraft(profile.defaultCurrency, profile.defaultTaxRate, todayIsoDate())
        );
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(
            error instanceof Error ? error.message : "Failed to start a new purchase order."
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const totals = useMemo(
    () => (draft ? computePurchaseOrderDraftTotals(draft.lineItems) : null),
    [draft]
  );

  if (loadError) {
    return (
      <WorkspaceState area="order" kind="error"
        action={<Link href="/documents/purchase-orders" className="workspace-button-secondary">Back to purchase orders</Link>}>
        {loadError}
      </WorkspaceState>
    );
  }

  if (!draft || !totals) {
    return <WorkspaceState area="order" kind="loading">Loading…</WorkspaceState>;
  }

  const update = (changes: Partial<PurchaseOrderDraft>) => {
    const next = { ...draft, ...changes };
    setDraft(next);
    // Errors already on screen are re-evaluated as the user types so a corrected field clears
    // immediately; fields not yet touched stay quiet until blur or submit.
    if (hasAnyPurchaseOrderDraftError(draftErrors)) {
      setDraftErrors(validatePurchaseOrderDraft(next));
    }
  };

  const updateLineItems = (lineItems: LineItem[]) => {
    setDraft({ ...draft, lineItems });
    if (hasAnyLineItemError(lineItemErrors)) {
      setLineItemErrors(validateLineItems(lineItems));
    }
  };

  const handleLineItemFieldChange = (id: string, field: keyof LineItem, value: string) => {
    updateLineItems(draft.lineItems.map((item) => (item.id === id ? { ...item, [field]: value } : item)));
  };

  const handleRemoveLineItem = (id: string) => {
    if (draft.lineItems.length === 1) {
      // Matches the invoice and estimate editors: the last row is cleared, never removed, so the
      // document always has somewhere to type.
      setDraft({ ...draft, lineItems: [newPurchaseOrderLineItem(defaultTaxRate)] });
      return;
    }
    setDraft({ ...draft, lineItems: draft.lineItems.filter((item) => item.id !== id) });
  };

  const handleDuplicateLineItem = (id: string) => {
    const index = draft.lineItems.findIndex((item) => item.id === id);
    if (index === -1) {
      return;
    }
    const duplicate = cloneLineItem(draft.lineItems[index]);
    setDraft({
      ...draft,
      lineItems: [...draft.lineItems.slice(0, index + 1), duplicate, ...draft.lineItems.slice(index + 1)],
    });
  };

  const handleMoveLineItemUp = (id: string) => {
    const index = draft.lineItems.findIndex((item) => item.id === id);
    if (index <= 0) {
      return;
    }
    const next = [...draft.lineItems];
    [next[index - 1], next[index]] = [next[index], next[index - 1]];
    setDraft({ ...draft, lineItems: next });
  };

  const handleMoveLineItemDown = (id: string) => {
    const index = draft.lineItems.findIndex((item) => item.id === id);
    if (index === -1 || index >= draft.lineItems.length - 1) {
      return;
    }
    const next = [...draft.lineItems];
    [next[index], next[index + 1]] = [next[index + 1], next[index]];
    setDraft({ ...draft, lineItems: next });
  };

  const handleSubmit = async () => {
    const nextDraftErrors = validatePurchaseOrderDraft(draft);
    const nextLineItemErrors = validateLineItems(draft.lineItems);

    if (hasAnyPurchaseOrderDraftError(nextDraftErrors) || hasAnyLineItemError(nextLineItemErrors)) {
      setDraftErrors(nextDraftErrors);
      setLineItemErrors(nextLineItemErrors);
      return;
    }

    if (!businessId) {
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const created = await createPurchaseOrder(businessId, buildCreatePurchaseOrderRequest(draft));
      // IG-307's completion criterion: the user lands on the purchase order they just created.
      router.push(`/documents/purchase-orders/${created.id}`);
    } catch (error: unknown) {
      setSubmitError(
        error instanceof Error ? error.message : "Failed to create this purchase order."
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="document-editor" data-tone="peach">
      <WorkspaceHeading
        area="order"
        eyebrow="Workspace / New purchase order"
        title="New Purchase Order"
        back={{ href: "/documents/purchase-orders", label: "Back to purchase orders" }}
        description="An order you are placing with a supplier. It gets its own numbering sequence, separate from the invoices you send to customers, and the number is assigned when you create it."
      />

      {suppliers.length === 0 ? (
        <p role="alert" className="workspace-notice" data-kind="pending">
          <span>
            You need at least one saved supplier before you can raise a purchase order. Suppliers are
            kept with your customer records.{" "}
            <Link href="/customers/new" className="font-semibold underline">
              Add a supplier
            </Link>
            .
          </span>
        </p>
      ) : null}

      {submitError ? (
        <p role="alert" className="workspace-notice" data-kind="error">
          <span>{submitError}</span>
          <button type="button" onClick={() => void handleSubmit()} className="font-semibold underline">
            Retry
          </button>
        </p>
      ) : null}

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
        className="record-edit-sheet"
      >
        <RecordFormLayout kind="order">
          <RecordFormSection number="01" title="Order details" description="Who you are ordering from, and when you need it.">
            <div className="brand-grid">
              <div className="brand-field">
                <label htmlFor="po-supplier">
                  Supplier<span aria-hidden="true"> *</span>
                </label>
                <select
                  id="po-supplier"
                  value={draft.supplierId}
                  onChange={(event) => update({ supplierId: event.target.value })}
                  onBlur={() => setDraftErrors(validatePurchaseOrderDraft(draft))}
                  disabled={suppliers.length === 0}
                  aria-required="true"
                  aria-invalid={draftErrors.supplierId ? true : undefined}
                  aria-describedby={draftErrors.supplierId ? "po-supplier-error" : undefined}
                >
                  <option value="">Choose a supplier…</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {customerDisplayName(supplier)}
                    </option>
                  ))}
                </select>
                {draftErrors.supplierId ? (
                  <p id="po-supplier-error" role="alert" className="brand-error">
                    {draftErrors.supplierId}
                  </p>
                ) : null}
              </div>

              <div className="brand-field">
                <label htmlFor="po-currency">
                  Currency<span aria-hidden="true"> *</span>
                </label>
                <select
                  id="po-currency"
                  value={draft.currency}
                  onChange={(event) => update({ currency: event.target.value })}
                  aria-required="true"
                >
                  {CURRENCY_OPTIONS.map((currency) => (
                    <option key={currency} value={currency}>
                      {currency}
                    </option>
                  ))}
                </select>
              </div>

              <div className="brand-field">
                <label htmlFor="po-issue-date">
                  Issue date<span aria-hidden="true"> *</span>
                </label>
                <input
                  id="po-issue-date"
                  type="date"
                  value={draft.issueDate}
                  onChange={(event) => update({ issueDate: event.target.value })}
                  onBlur={() => setDraftErrors(validatePurchaseOrderDraft(draft))}
                  aria-required="true"
                  aria-invalid={draftErrors.issueDate ? true : undefined}
                  aria-describedby={draftErrors.issueDate ? "po-issue-date-error" : undefined}
                />
                {draftErrors.issueDate ? (
                  <p id="po-issue-date-error" role="alert" className="brand-error">
                    {draftErrors.issueDate}
                  </p>
                ) : null}
              </div>

              <div className="brand-field">
                <label htmlFor="po-due-date">
                  Required by<span aria-hidden="true"> *</span>
                </label>
                <input
                  id="po-due-date"
                  type="date"
                  value={draft.dueDate}
                  onChange={(event) => update({ dueDate: event.target.value })}
                  onBlur={() => setDraftErrors(validatePurchaseOrderDraft(draft))}
                  aria-required="true"
                  aria-invalid={draftErrors.dueDate ? true : undefined}
                  aria-describedby={draftErrors.dueDate ? "po-due-date-error" : undefined}
                />
                {draftErrors.dueDate ? (
                  <p id="po-due-date-error" role="alert" className="brand-error">
                    {draftErrors.dueDate}
                  </p>
                ) : null}
              </div>

              <div className="brand-field brand-span">
                <label htmlFor="po-reference">
                  Reference
                </label>
                <input
                  id="po-reference"
                  type="text"
                  value={draft.reference}
                  maxLength={100}
                  onChange={(event) => update({ reference: event.target.value })}
                />
              </div>
            </div>
          </RecordFormSection>

          <RecordFormSection number="02" title="What you are ordering" description="Add each product or service with its quantity and price.">
            <div className="[&>fieldset]:mt-0 [&>fieldset]:border-t-0 [&>fieldset]:pt-0 [&>fieldset>legend]:sr-only">
              <LineItemsSection
                items={draft.lineItems}
                errors={lineItemErrors}
                onFieldChange={handleLineItemFieldChange}
                onFieldBlur={() => setLineItemErrors(validateLineItems(draft.lineItems))}
                onAdd={() => setDraft({ ...draft, lineItems: [...draft.lineItems, newPurchaseOrderLineItem(defaultTaxRate)] })}
                onMoveUp={handleMoveLineItemUp}
                onMoveDown={handleMoveLineItemDown}
                onDuplicate={handleDuplicateLineItem}
                onRemove={handleRemoveLineItem}
              />
            </div>

            <div className="mt-6 border-t border-border pt-4">
              <dl className="ml-auto max-w-xs space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="font-mono tabular-nums text-ink">{formatCurrency(totals.subtotal, draft.currency)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Tax</dt>
                  <dd className="font-mono tabular-nums text-ink">{formatCurrency(totals.taxAmount, draft.currency)}</dd>
                </div>
                <div className="flex justify-between gap-4 border-t border-ink pt-2 text-base font-bold">
                  <dt className="text-ink">Total</dt>
                  <dd className="font-mono tabular-nums text-ink">{formatCurrency(totals.total, draft.currency)}</dd>
                </div>
              </dl>
              <p className="mt-2 text-right text-xs text-muted">
                Preview only — these are recalculated when the order is created.
              </p>
            </div>
          </RecordFormSection>

          <RecordFormSection number="03" title="Delivery and terms" description="Optional instructions that travel with the order.">
            <div className="flex flex-col gap-4">
              <div className="brand-field">
                <label htmlFor="po-delivery-instructions">
                  Delivery instructions
                </label>
                <textarea
                  id="po-delivery-instructions"
                  value={draft.deliveryInstructions}
                  onChange={(event) => update({ deliveryInstructions: event.target.value })}
                  rows={4}
                  maxLength={2000}
                />
              </div>

              <div className="brand-field">
                <label htmlFor="po-terms">
                  Terms
                </label>
                <textarea
                  id="po-terms"
                  value={draft.terms}
                  onChange={(event) => update({ terms: event.target.value })}
                  rows={4}
                  maxLength={2000}
                />
              </div>

              <div className="brand-field">
                <label htmlFor="po-notes">
                  Notes
                </label>
                <textarea
                  id="po-notes"
                  value={draft.notes}
                  onChange={(event) => update({ notes: event.target.value })}
                  rows={4}
                  maxLength={2000}
                />
              </div>
            </div>
          </RecordFormSection>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border p-4">
            <Link href="/documents/purchase-orders" className="workspace-button-secondary">
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting || suppliers.length === 0}
              className="workspace-button-primary"
            >
              {submitting ? "Creating…" : "Create purchase order"}
            </button>
          </div>
        </RecordFormLayout>
      </form>
    </div>
  );
}
