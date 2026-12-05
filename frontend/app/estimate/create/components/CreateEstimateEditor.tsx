"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BILL_TO_FIELD, ESTIMATE_HEADER_FIELDS, FROM_FIELD, SHIP_TO_FIELD, validateField } from "../../../invoice/create/lib/fields";
import { hasAnyError, validateHeaderFields, type FieldErrors } from "../../../invoice/create/lib/invoiceDraft";
import { calculateInvoiceTotals, validateInvoiceDiscountValue, type InvoiceDiscountType } from "../../../invoice/create/lib/invoiceTotals";
import {
  cloneLineItem,
  createEmptyLineItem,
  hasAnyLineItemError,
  toCalculationInput,
  validateLineItems,
  type LineItem,
  type LineItemErrors,
} from "../../../invoice/create/lib/lineItems";
import { getDefaultCustomization, sanitizeTemplateCustomization } from "../../../invoice/create/lib/templateCustomization";
import { fetchTemplates, type Template } from "../../../invoice/create/lib/templates";
import { downloadInvoicePdf } from "../../../invoice/create/lib/invoicePdf";
import { WorkspaceHeading, WorkspaceState } from "../../../components/ui/WorkspaceCollection";
import { DocumentEditorCard, DocumentPreviewPane, DocumentTextFields } from "../../../invoice/create/components/DocumentEditorParts";
import styles from "../../../invoice/create/components/InvoiceCreation.module.css";
import { InvoiceEditorLayout } from "../../../invoice/create/components/InvoiceEditorLayout";
import { InvoiceHeaderSection } from "../../../invoice/create/components/InvoiceHeaderSection";
import { LineItemsSection } from "../../../invoice/create/components/LineItemsSection";
import { InvoiceTotalsSection } from "../../../invoice/create/components/InvoiceTotalsSection";
import { TextAreaField } from "../../../invoice/create/components/TextAreaField";
import { CustomerPicker } from "../../../invoice/create/components/CustomerPicker";
import { EditorModeTabs } from "../../../invoice/create/components/EditorModeTabs";
import { formatCustomerForBillTo } from "../../../invoice/create/lib/customerPicker";
import { formatBusinessProfileForSeller } from "../../../invoice/create/lib/businessProfileSeller";
import { getBusinessProfile, generateNextEstimateNumber } from "../../../lib/business";
import { listCustomers, type Customer } from "../../../lib/customers";
import { buildEstimateSavePayload, createEmptyEditableEstimate, createEstimate, updateEstimate, type EditableEstimate } from "../../../lib/estimate";
import { buildEstimatePdfPayloadFromEditable } from "../../../lib/estimatePdf";

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * IG-220: an authenticated-only create flow ("As a registered user" - the AC's own wording,
 * unlike the invoice editor's anonymous-first design), so this deliberately mirrors
 * InvoiceDetail.tsx's structure (an authenticated editor reusing the shared sub-components) rather
 * than CreateInvoiceEditor.tsx - that component is heavily coupled to anonymous drafts,
 * localStorage auto-save and the account gate, none of which apply here. Adds the customer picker
 * (IG-56) since, unlike InvoiceDetail's edit-only page, this genuinely is a create flow.
 */
export function CreateEstimateEditor() {
  const router = useRouter();
  const [editable, setEditable] = useState<EditableEstimate | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savedEstimateId, setSavedEstimateId] = useState<string | null>(null);
  const [headerErrors, setHeaderErrors] = useState<FieldErrors>({});
  const [sellerError, setSellerError] = useState<string | undefined>();
  const [customerError, setCustomerError] = useState<string | undefined>();
  const [shipToError, setShipToError] = useState<string | undefined>();
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [lineItemErrors, setLineItemErrors] = useState<Record<string, LineItemErrors>>({});
  const [discountError, setDiscountError] = useState<string | undefined>();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [templatesError, setTemplatesError] = useState<string | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [advancedVisible, setAdvancedVisible] = useState(false);

  // Bootstraps a brand-new estimate once: business profile (seller/currency defaults) and the
  // next estimate number (a real server-side side effect - generateNextEstimateNumber increments
  // NextEstimateNumber, so this must run exactly once, not speculatively/on every render).
  useEffect(() => {
    let cancelled = false;
    const issueDate = todayIsoDate();
    Promise.all([getBusinessProfile(), generateNextEstimateNumber()])
      .then(([profile, generated]) => {
        if (cancelled) {
          return;
        }
        setEditable(createEmptyEditableEstimate(profile.defaultCurrency, issueDate, addDaysIso(issueDate, 14)));
        setEditable((current) =>
          current
            ? {
                ...current,
                header: { ...current.header, invoiceNumber: generated.estimateNumber },
                seller: formatBusinessProfileForSeller(profile),
              }
            : current,
        );
      })
      .catch((error) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : "Failed to start a new estimate.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchTemplates()
      .then((loaded) => {
        if (!cancelled) {
          setTemplates(loaded);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTemplatesError("Failed to load templates.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setTemplatesLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    listCustomers()
      .then((loaded) => {
        if (!cancelled) {
          setCustomers(loaded);
        }
      })
      .catch(() => {
        // Same reasoning as CreateInvoiceEditor - the picker is a convenience, not required to
        // create an estimate, so a failed fetch here just means an empty (not broken) picker.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedTemplateCode = templates.find((template) => template.id === editable?.templateId)?.templateCode ?? "";

  const parsedDiscountValue = editable && editable.discountValue.trim().length > 0 ? Number.parseFloat(editable.discountValue) : null;
  const totals = useMemo(
    () =>
      editable
        ? calculateInvoiceTotals(
            editable.lineItems.map(toCalculationInput),
            editable.discountType,
            Number.isFinite(parsedDiscountValue) ? parsedDiscountValue : null,
            "Exclusive",
          )
        : null,
    [editable, parsedDiscountValue],
  );

  if (loadError) {
    return (
      <WorkspaceState area="estimate" kind="error"
        action={<Link href="/documents/estimates" className="workspace-button-secondary">Back to estimates</Link>}>
        {loadError}
      </WorkspaceState>
    );
  }

  if (!editable) {
    return <WorkspaceState area="estimate" kind="loading">Loading…</WorkspaceState>;
  }

  const handleHeaderChange = (name: string, value: string) => {
    const nextHeader = { ...editable.header, [name]: value };
    setEditable({ ...editable, header: nextHeader });
    if (hasAnyError(headerErrors)) {
      setHeaderErrors(validateHeaderFields(nextHeader));
    }
  };

  const handleHeaderBlur = () => {
    setHeaderErrors(validateHeaderFields(editable.header));
  };

  const handleSelectCustomer = (customer: Customer) => {
    const value = formatCustomerForBillTo(customer);
    setEditable({ ...editable, customer: value });
    if (customerError) {
      setCustomerError(validateField(value, BILL_TO_FIELD));
    }
    setSelectedCustomerId(customer.id);
  };

  const handleLineItemFieldChange = (id: string, field: keyof LineItem, value: string) => {
    const nextItems = editable.lineItems.map((item) => (item.id === id ? { ...item, [field]: value } : item));
    setEditable({ ...editable, lineItems: nextItems });
    if (hasAnyLineItemError(lineItemErrors)) {
      setLineItemErrors(validateLineItems(nextItems));
    }
  };

  const handleLineItemFieldBlur = () => {
    setLineItemErrors(validateLineItems(editable.lineItems));
  };

  const handleAddLineItem = () => {
    setEditable({ ...editable, lineItems: [...editable.lineItems, createEmptyLineItem()] });
  };

  const handleRemoveLineItem = (id: string) => {
    if (editable.lineItems.length === 1) {
      setEditable({ ...editable, lineItems: [createEmptyLineItem()] });
      return;
    }
    setEditable({ ...editable, lineItems: editable.lineItems.filter((item) => item.id !== id) });
  };

  const handleDuplicateLineItem = (id: string) => {
    const index = editable.lineItems.findIndex((item) => item.id === id);
    if (index === -1) {
      return;
    }
    const duplicate = cloneLineItem(editable.lineItems[index]);
    setEditable({ ...editable, lineItems: [...editable.lineItems.slice(0, index + 1), duplicate, ...editable.lineItems.slice(index + 1)] });
  };

  const handleMoveLineItemUp = (id: string) => {
    const index = editable.lineItems.findIndex((item) => item.id === id);
    if (index <= 0) {
      return;
    }
    const next = [...editable.lineItems];
    [next[index - 1], next[index]] = [next[index], next[index - 1]];
    setEditable({ ...editable, lineItems: next });
  };

  const handleMoveLineItemDown = (id: string) => {
    const index = editable.lineItems.findIndex((item) => item.id === id);
    if (index === -1 || index >= editable.lineItems.length - 1) {
      return;
    }
    const next = [...editable.lineItems];
    [next[index], next[index + 1]] = [next[index + 1], next[index]];
    setEditable({ ...editable, lineItems: next });
  };

  const handleTemplateSelect = (templateId: string) => {
    const selected = templates.find((template) => template.id === templateId);
    setEditable({
      ...editable,
      templateId,
      templateCustomization: selected ? getDefaultCustomization(selected.templateCode) : editable.templateCustomization,
    });
  };

  const isValid = () =>
    !hasAnyError(validateHeaderFields(editable.header)) &&
    !validateField(editable.seller, FROM_FIELD) &&
    !validateField(editable.customer, BILL_TO_FIELD) &&
    !validateField(editable.shipTo, SHIP_TO_FIELD) &&
    !hasAnyLineItemError(validateLineItems(editable.lineItems)) &&
    !validateInvoiceDiscountValue(editable.discountType, editable.discountValue);

  const handleSave = async () => {
    if (!isValid()) {
      setHeaderErrors(validateHeaderFields(editable.header));
      setSellerError(validateField(editable.seller, FROM_FIELD));
      setCustomerError(validateField(editable.customer, BILL_TO_FIELD));
      setShipToError(validateField(editable.shipTo, SHIP_TO_FIELD));
      setLineItemErrors(validateLineItems(editable.lineItems));
      setDiscountError(validateInvoiceDiscountValue(editable.discountType, editable.discountValue));
      // Never leave an error behind the Basic view.
      const header = validateHeaderFields(editable.header);
      if (header.dueDate || header.reference || validateField(editable.shipTo, SHIP_TO_FIELD) ||
        validateInvoiceDiscountValue(editable.discountType, editable.discountValue)) {
        setAdvancedVisible(true);
      }
      return;
    }

    setSaveStatus("saving");
    setSaveError(null);
    try {
      const payload = buildEstimateSavePayload(editable, selectedCustomerId);
      const saved = savedEstimateId ? await updateEstimate(savedEstimateId, payload) : await createEstimate(payload);
      setSavedEstimateId(saved.id);
      setSaveStatus("saved");
    } catch (error) {
      setSaveStatus("error");
      setSaveError(error instanceof Error ? error.message : "Failed to save this estimate.");
    }
  };

  const handleDownloadPdf = async () => {
    setPdfDownloading(true);
    setPdfError(null);
    try {
      const payload = buildEstimatePdfPayloadFromEditable(editable, selectedTemplateCode);
      await downloadInvoicePdf(payload);
    } catch (error) {
      setPdfError(error instanceof Error ? error.message : "Failed to generate the PDF.");
    } finally {
      setPdfDownloading(false);
    }
  };

  return (
    <InvoiceEditorLayout
      embedded
      workspaceHeading={
        // IG-220 AC: visually distinguishable from an invoice, on screen.
        <WorkspaceHeading
          area="estimate"
          eyebrow="Workspace / New estimate"
          title="New Estimate"
          back={{ href: "/documents/estimates", label: "Back to estimates" }}
          description="Enter who you’re quoting and what the work costs. Your estimate updates as you type."
        />
      }
      editor={
        <DocumentEditorCard
            toolbar={<EditorModeTabs label="Estimate form detail level" advancedVisible={advancedVisible} onChange={setAdvancedVisible} />}
            appearanceLabel="Estimate appearance"
            templates={templates}
            selectedTemplateId={editable.templateId}
            templatesLoading={templatesLoading}
            templatesError={templatesError}
            onTemplateSelect={handleTemplateSelect}
            customization={editable.templateCustomization}
            onCustomizationChange={(next) => setEditable({ ...editable, templateCustomization: sanitizeTemplateCustomization(next, selectedTemplateCode) })}
          >
            <div className={styles.start}>
              <div className={styles.parties}>
                <div className={styles.party}>
                  <TextAreaField
                    field={FROM_FIELD}
                    value={editable.seller}
                    error={sellerError}
                    rows={3}
                    onChange={(_name, value) => {
                      setEditable({ ...editable, seller: value });
                      if (sellerError) {
                        setSellerError(validateField(value, FROM_FIELD));
                      }
                    }}
                    onBlur={() => setSellerError(validateField(editable.seller, FROM_FIELD))}
                  />
                </div>
                <div className={styles.party}>
                  <TextAreaField
                    field={BILL_TO_FIELD}
                    value={editable.customer}
                    error={customerError}
                    rows={3}
                    onChange={(_name, value) => {
                      setEditable({ ...editable, customer: value });
                      setSelectedCustomerId(null);
                      if (customerError) {
                        setCustomerError(validateField(value, BILL_TO_FIELD));
                      }
                    }}
                    onBlur={() => setCustomerError(validateField(editable.customer, BILL_TO_FIELD))}
                  />
                  {customers.length > 0 ? (
                    <details className={styles.optional}>
                      <summary>Use a saved customer</summary>
                      <CustomerPicker customers={customers} onSelect={handleSelectCustomer} />
                    </details>
                  ) : null}
                </div>
                <div className={styles.party} hidden={!advancedVisible}>
                  <TextAreaField
                    field={SHIP_TO_FIELD}
                    value={editable.shipTo}
                    error={shipToError}
                    rows={3}
                    onChange={(_name, value) => {
                      setEditable({ ...editable, shipTo: value });
                      if (shipToError) {
                        setShipToError(validateField(value, SHIP_TO_FIELD));
                      }
                    }}
                    onBlur={() => setShipToError(validateField(editable.shipTo, SHIP_TO_FIELD))}
                  />
                </div>
              </div>
              <div className={styles.details}>
                <InvoiceHeaderSection
                  compact
                  values={editable.header}
                  currency={editable.currency}
                  errors={headerErrors}
                  advancedVisible={advancedVisible}
                  fields={ESTIMATE_HEADER_FIELDS}
                  legend="Estimate details"
                  onFieldChange={handleHeaderChange}
                  onFieldBlur={handleHeaderBlur}
                  onCurrencyChange={(value) => setEditable({ ...editable, currency: value })}
                />
              </div>
            </div>

            <LineItemsSection
              compact
              basic={!advancedVisible}
              items={editable.lineItems}
              errors={lineItemErrors}
              onFieldChange={handleLineItemFieldChange}
              onFieldBlur={handleLineItemFieldBlur}
              onAdd={handleAddLineItem}
              onMoveUp={handleMoveLineItemUp}
              onMoveDown={handleMoveLineItemDown}
              onDuplicate={handleDuplicateLineItem}
              onRemove={handleRemoveLineItem}
            />

            {totals ? (
              <InvoiceTotalsSection
                compact={!advancedVisible}
                showAmountDue={false}
                currency={editable.currency}
                discountType={editable.discountType}
                discountValue={editable.discountValue}
                discountError={discountError}
                onDiscountTypeChange={(value: InvoiceDiscountType) => {
                  setEditable({ ...editable, discountType: value, discountValue: value === "None" ? "" : editable.discountValue });
                  setDiscountError(undefined);
                }}
                onDiscountValueChange={(value) => {
                  setEditable({ ...editable, discountValue: value });
                  if (discountError) {
                    setDiscountError(validateInvoiceDiscountValue(editable.discountType, value));
                  }
                }}
                onDiscountBlur={() => setDiscountError(validateInvoiceDiscountValue(editable.discountType, editable.discountValue))}
                totals={totals}
              />
            ) : null}

            <div hidden={!advancedVisible}>
              <DocumentTextFields
              terms={editable.terms}
              notes={editable.notes}
              paymentInstructions={editable.paymentInstructions}
              onChange={(field, value) => setEditable({ ...editable, [field]: value })}
            />
            </div>

            <div className={styles.actions}>
              <button type="button" onClick={() => void handleDownloadPdf()} disabled={pdfDownloading}
                className="workspace-button-secondary disabled:opacity-50">
                {pdfDownloading ? "Generating…" : "Download PDF"}
              </button>
              <button type="button" onClick={() => void handleSave()} disabled={saveStatus === "saving"}
                className="workspace-button-primary disabled:opacity-50">
                {saveStatus === "saving" ? "Saving…" : "Save"}
              </button>
            </div>

            {pdfError ? (
              <p role="alert" className="workspace-notice" data-kind="error">
                {pdfError}
              </p>
            ) : null}
            {saveStatus === "saved" ? (
              <p role="status" className="workspace-notice" data-kind="success">
                Saved.{" "}
                <button type="button" onClick={() => router.push(`/documents/estimates/${savedEstimateId}`)} className="font-semibold underline">
                  View saved estimate
                </button>
              </p>
            ) : null}
            {saveStatus === "error" ? (
              <p role="alert" className="workspace-notice" data-kind="error">
                <span>{saveError}</span>
                <button type="button" onClick={() => void handleSave()} className="font-semibold underline">
                  Retry
                </button>
              </p>
            ) : null}
          </DocumentEditorCard>
      }
      preview={totals ? (
          <DocumentPreviewPane
            documentName="Estimate"
            templates={templates}
            templateId={editable.templateId}
            header={editable.header}
            currency={editable.currency}
            seller={editable.seller}
            customer={editable.customer}
            shipTo={editable.shipTo}
            lineItems={editable.lineItems}
            totals={totals}
            notes={editable.notes}
            terms={editable.terms}
            paymentInstructions={editable.paymentInstructions}
            templateCustomization={editable.templateCustomization}
          />
        ) : null}
    />
  );
}
