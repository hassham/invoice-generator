import { businessRoute } from "./business";
import type { InvoiceSavePayload } from "../invoice/create/lib/invoiceSave";
import type { FieldValues } from "../invoice/create/lib/invoiceDraft";
import { createEmptyLineItem, toCalculationInput, type LineItem } from "../invoice/create/lib/lineItems";
import type { InvoiceDiscountType } from "../invoice/create/lib/invoiceTotals";
import type { TemplateCustomization } from "../invoice/create/lib/templateCustomization";

export interface InvoiceDetailLineItem {
  description: string;
  quantity: number;
  unit: string | null;
  unitPrice: number;
  taxRate: number;
  discount: number;
}

export interface InvoiceDetail {
  id: string;
  customerId: string;
  invoiceNumber: string;
  status: string;
  /** IG-315: null/absent until the invoice is issued by an email send or "Mark as Issued". */
  issuedAt?: string | null;
  issueDate: string;
  dueDate: string;
  reference: string | null;
  currency: string;
  seller: string;
  customer: string;
  shipTo: string | null;
  items: InvoiceDetailLineItem[];
  invoiceDiscountType: InvoiceDiscountType;
  invoiceDiscountValue: number | null;
  notes: string | null;
  terms: string | null;
  paymentInstructions: string | null;
  templateId: string | null;
  templateCustomization: TemplateCustomization | null;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  amountPaid: number;
  amountDue: number;
  createdAt: string;
  updatedAt: string;
}

/** IG-47: the editable shape this page's form works with - InvoiceDetail's numeric/nullable
 * fields converted to the string/non-null form the shared editor sub-components (FormField,
 * TextAreaField, LineItemsSection) expect, matching InvoiceDraft's own conventions. */
export interface EditableInvoice {
  header: FieldValues;
  currency: string;
  seller: string;
  customer: string;
  shipTo: string;
  lineItems: LineItem[];
  invoiceDiscountType: InvoiceDiscountType;
  invoiceDiscountValue: string;
  notes: string;
  terms: string;
  /** Shown/edited as one free-text field (confirmed with the user) - the DB only stores payment
   * instructions as one flat column, so there's nothing structured to reconstruct here. */
  paymentInstructions: string;
  templateId: string;
  templateCustomization: TemplateCustomization;
}

function taxRateToPreset(taxRate: number): { taxRatePreset: LineItem["taxRatePreset"]; customTaxRate: string } {
  const presets: LineItem["taxRatePreset"][] = ["0", "5", "10", "15", "20"];
  const match = presets.find((preset) => Number(preset) === taxRate);
  return match ? { taxRatePreset: match, customTaxRate: "" } : { taxRatePreset: "custom", customTaxRate: String(taxRate) };
}

function toLineItem(item: InvoiceDetailLineItem, index: number): LineItem {
  const { taxRatePreset, customTaxRate } = taxRateToPreset(item.taxRate);
  return {
    id: `existing-line-item-${index}`,
    description: item.description,
    quantity: String(item.quantity),
    unit: item.unit ?? "",
    unitPrice: String(item.unitPrice),
    taxRatePreset,
    customTaxRate,
    discount: String(item.discount),
  };
}

const DEFAULT_TEMPLATE_CUSTOMIZATION: TemplateCustomization = {
  primaryColor: "#0f172a",
  accentColor: "#0f172a",
  font: "Arial, Helvetica, sans-serif",
  headerStyle: "Banner",
};

export function toEditableInvoice(detail: InvoiceDetail): EditableInvoice {
  return {
    header: {
      invoiceNumber: detail.invoiceNumber,
      issueDate: detail.issueDate,
      dueDate: detail.dueDate,
      reference: detail.reference ?? "",
    },
    currency: detail.currency,
    seller: detail.seller,
    customer: detail.customer,
    shipTo: detail.shipTo ?? "",
    lineItems: detail.items.length > 0 ? detail.items.map(toLineItem) : [createEmptyLineItem()],
    invoiceDiscountType: detail.invoiceDiscountType,
    invoiceDiscountValue: detail.invoiceDiscountValue !== null ? String(detail.invoiceDiscountValue) : "",
    notes: detail.notes ?? "",
    terms: detail.terms ?? "",
    paymentInstructions: detail.paymentInstructions ?? "",
    templateId: detail.templateId ?? "",
    templateCustomization: detail.templateCustomization ?? DEFAULT_TEMPLATE_CUSTOMIZATION,
  };
}

function nullIfEmpty(value: string): string | null {
  return value.trim().length > 0 ? value : null;
}

/**
 * Maps this page's editable state back into the shared InvoiceSavePayload shape - the free-text
 * Payment Instructions field rides in as `customInstructions` with `paymentInstructions: null`,
 * which InvoiceService.FormatPaymentInstructions on the backend passes through verbatim when no
 * structured fields are given (confirmed: no relabeling, no separator prepended), so this
 * round-trips losslessly through GET -> edit -> PUT with no backend change needed.
 */
export function buildInvoiceUpdatePayload(editable: EditableInvoice): InvoiceSavePayload {
  const parsedDiscountValue = editable.invoiceDiscountValue.trim().length > 0 ? Number.parseFloat(editable.invoiceDiscountValue) : null;

  return {
    invoiceNumber: editable.header.invoiceNumber,
    issueDate: editable.header.issueDate,
    dueDate: editable.header.dueDate,
    reference: nullIfEmpty(editable.header.reference),
    currency: editable.currency,
    seller: editable.seller,
    customer: editable.customer,
    shipTo: nullIfEmpty(editable.shipTo),
    // IG-56's picker is create-flow only (documented scope decision). With no id the server keeps
    // the saved customer unless the name line of Bill To changes who is billed.
    customerId: null,
    items: editable.lineItems.map((item) => {
      const numeric = toCalculationInput(item);
      return {
        description: item.description,
        quantity: numeric.quantity,
        unit: nullIfEmpty(item.unit),
        unitPrice: numeric.unitPrice,
        taxRate: numeric.taxRate,
        discount: numeric.discount,
      };
    }),
    invoiceDiscountType: editable.invoiceDiscountType,
    invoiceDiscountValue: Number.isFinite(parsedDiscountValue) ? parsedDiscountValue : null,
    taxCalculationMethod: "Exclusive",
    notes: nullIfEmpty(editable.notes),
    terms: nullIfEmpty(editable.terms),
    customInstructions: nullIfEmpty(editable.paymentInstructions),
    paymentInstructions: null,
    templateId: nullIfEmpty(editable.templateId),
    templateCustomization: editable.templateCustomization,
  };
}

function baseUrl(): string {
  return process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5094";
}

async function parseErrorDetail(response: Response, fallback: string): Promise<string> {
  const problem = await response.json().catch(() => null);
  return problem?.detail ?? fallback;
}

/** IG-47: account-owned, same credentials:"include" convention as lib/auth.ts/lib/customers.ts. */
export async function getInvoice(id: string): Promise<InvoiceDetail> {
  const response = await fetch(await businessRoute(`/invoices/${id}`), { credentials: "include" });

  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, "Failed to load this invoice."));
  }

  return response.json();
}

/** Subset of InvoiceDetail returned by the cancel/save endpoints - enough to merge the new
 * status/timestamps into already-loaded detail state without a second GET. */
export interface InvoiceSummary {
  id: string;
  status: string;
  updatedAt: string;
}

/** IG-49 / FSD section 52: cancelling is a status transition, not a field edit - a Paid invoice
 * rejects with a 409 (surfaced via the thrown error's message), everything else transitions. */
export async function cancelInvoice(id: string): Promise<InvoiceSummary> {
  const response = await fetch(await businessRoute(`/invoices/${id}/cancel`), { method: "POST", credentials: "include" });

  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, "Failed to cancel this invoice."));
  }

  return response.json();
}

/** IG-315: explicit "Mark as Issued" for an invoice handed over without the email feature. The
 * server keeps the first issue date, so calling it again is harmless. A cancelled invoice is
 * rejected with a 409 (surfaced via the thrown error's message). */
export async function markInvoiceIssued(id: string): Promise<InvoiceDetail> {
  const response = await fetch(await businessRoute(`/invoices/${id}/mark-issued`), { method: "POST", credentials: "include" });

  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, "Failed to mark this invoice as issued."));
  }

  return response.json();
}

/** IG-49 / FSD section 53: always a soft delete (archival) server-side, regardless of status -
 * never removes financial history. */
export async function deleteInvoice(id: string): Promise<void> {
  const response = await fetch(await businessRoute(`/invoices/${id}`), { method: "DELETE", credentials: "include" });

  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, "Failed to delete this invoice."));
  }
}

/** IG-48 / FSD section 51: creates a new Draft invoice copying Customer/Items/Tax
 * settings/Notes/Terms/Template from this one - the id in the response is enough to navigate
 * straight to the new duplicate's own detail page. */
export async function duplicateInvoice(id: string): Promise<InvoiceSummary> {
  const response = await fetch(await businessRoute(`/invoices/${id}/duplicate`), { method: "POST", credentials: "include" });

  if (!response.ok) {
    throw new Error(await parseErrorDetail(response, "Failed to duplicate this invoice."));
  }

  return response.json();
}
