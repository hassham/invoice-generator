"use client";

import Link from "next/link";
import { WorkspaceHeading, WorkspaceMetrics, WorkspaceState } from "../../../../components/ui/WorkspaceCollection";
import { StatusBadge, toneForInvoiceStatus } from "../../../../components/ui/StatusBadge";
import { useEffect, useMemo, useState } from "react";
import { BILL_TO_FIELD, ESTIMATE_HEADER_FIELDS, FROM_FIELD, SHIP_TO_FIELD, validateField } from "../../../../invoice/create/lib/fields";
import { hasAnyError, validateHeaderFields, type FieldErrors } from "../../../../invoice/create/lib/invoiceDraft";
import { calculateInvoiceTotals, validateInvoiceDiscountValue, type InvoiceDiscountType } from "../../../../invoice/create/lib/invoiceTotals";
import {
  cloneLineItem,
  createEmptyLineItem,
  hasAnyLineItemError,
  toCalculationInput,
  validateLineItems,
  type LineItem,
  type LineItemErrors,
} from "../../../../invoice/create/lib/lineItems";
import { getDefaultCustomization, sanitizeTemplateCustomization } from "../../../../invoice/create/lib/templateCustomization";
import { fetchTemplates, type Template } from "../../../../invoice/create/lib/templates";
import { downloadInvoicePdf } from "../../../../invoice/create/lib/invoicePdf";
import { DocumentEditorCard, DocumentPreviewPane, DocumentTextFields } from "../../../../invoice/create/components/DocumentEditorParts";
import styles from "../../../../invoice/create/components/InvoiceCreation.module.css";
import { InvoiceEditorLayout } from "../../../../invoice/create/components/InvoiceEditorLayout";
import { InvoiceHeaderSection } from "../../../../invoice/create/components/InvoiceHeaderSection";
import { LineItemsSection } from "../../../../invoice/create/components/LineItemsSection";
import { InvoiceTotalsSection } from "../../../../invoice/create/components/InvoiceTotalsSection";
import { TextAreaField } from "../../../../invoice/create/components/TextAreaField";
import { buildEstimatePdfPayloadFromEditable } from "../../../../lib/estimatePdf";
import { buildEstimateSavePayload, getEstimate, toEditableEstimate, updateEstimate, type EditableEstimate, type EstimateDetail as EstimateDetailData } from "../../../../lib/estimate";
import { SendEstimateEmailDialog } from "./SendEstimateEmailDialog";
import { EstimateEmailHistorySection } from "./EstimateEmailHistorySection";
import { ConvertToInvoiceDialog } from "./ConvertToInvoiceDialog";

type LoadState = "loading" | "loaded" | "error";

function formatCurrency(amount: number, currency: string): string {
  return `${currency} ${amount.toFixed(2)}`;
}

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString();
}

interface EstimateDetailProps {
  estimateId: string;
}

/**
 * IG-220/221: mirrors InvoiceDetail.tsx's structure closely, trimmed to what this epic has built
 * so far - Save, Download PDF, and Send by Email (with its own history section). No Cancel/
 * Delete/Duplicate/Accept/Decline/Convert-to-Invoice actions yet (later Stories in Epic IG-207 -
 * see IEstimateService's own doc comment for why the backend has no such methods to call yet
 * either).
 */
export function EstimateDetail({ estimateId }: EstimateDetailProps) {
  const [state, setState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [detail, setDetail] = useState<EstimateDetailData | null>(null);
  const [editable, setEditable] = useState<EditableEstimate | null>(null);
  const [headerErrors, setHeaderErrors] = useState<FieldErrors>({});
  const [sellerError, setSellerError] = useState<string | undefined>();
  const [customerError, setCustomerError] = useState<string | undefined>();
  const [shipToError, setShipToError] = useState<string | undefined>();
  const [lineItemErrors, setLineItemErrors] = useState<Record<string, LineItemErrors>>({});
  const [discountError, setDiscountError] = useState<string | undefined>();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [templatesError, setTemplatesError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  // Bumped on every successful send so <EstimateEmailHistorySection key={emailHistoryRefreshKey}>
  // remounts and refetches - same pattern InvoiceDetail.tsx uses for its own history section.
  const [emailHistoryRefreshKey, setEmailHistoryRefreshKey] = useState(0);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [convertDialogOpen, setConvertDialogOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getEstimate(estimateId)
      .then((loaded) => {
        if (cancelled) {
          return;
        }
        setDetail(loaded);
        setEditable(toEditableEstimate(loaded));
        setState("loaded");
      })
      .catch((error) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : "Failed to load this estimate.");
          setState("error");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [estimateId]);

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

  if (state === "loading") {
    return <WorkspaceState area="estimate" kind="loading">Loading estimate…</WorkspaceState>;
  }

  if (state === "error" || !detail || !editable) {
    return (
      <WorkspaceState area="estimate" kind="error"
        action={<Link href="/documents/estimates" className="workspace-button-secondary">Back to estimates</Link>}>
        {loadError}
      </WorkspaceState>
    );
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
      return;
    }

    setSaveStatus("saving");
    setSaveError(null);
    try {
      const payload = buildEstimateSavePayload(editable);
      const saved = await updateEstimate(estimateId, payload);
      setDetail((current) => (current ? { ...current, ...saved } : current));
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
    <div>
      <InvoiceEditorLayout
        embedded
        workspaceHeading={
          <>
            <WorkspaceHeading
              area="estimate"
              eyebrow="Workspace / Saved estimate"
              title={detail.estimateNumber}
              back={{ href: "/documents/estimates", label: "Back to estimates" }}
              description={<StatusBadge tone={toneForInvoiceStatus(detail.status)} label={detail.status} />}
            />

            <section aria-label="Estimate actions" className="invoice-action-bar">
              <p>Estimate actions</p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf()}
                  disabled={pdfDownloading}
                  className="workspace-button-secondary"
                >
                  {pdfDownloading ? "Generating…" : "Download PDF"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmailSent(false);
                    setEmailDialogOpen(true);
                  }}
                  className="workspace-button-secondary"
                >
                  Send by Email
                </button>
                {detail.status === "Accepted" ? (
                  <button
                    type="button"
                    onClick={() => setConvertDialogOpen(true)}
                    className="workspace-button-secondary"
                  >
                    Convert to Invoice
                  </button>
                ) : null}
              </div>
            </section>

            {emailDialogOpen ? (
              <SendEstimateEmailDialog
                estimateId={estimateId}
                estimateNumber={detail.estimateNumber}
                customerId={detail.customerId}
                onClose={() => setEmailDialogOpen(false)}
                onSent={() => {
                  setEmailDialogOpen(false);
                  setEmailSent(true);
                  setEmailHistoryRefreshKey((key) => key + 1);
                  // IG-262: sending may have just transitioned status Draft -> Sent - refetch so the
                  // status pill/badge reflects it instead of only updating after the next full reload.
                  getEstimate(estimateId).then((loaded) => {
                    setDetail(loaded);
                    setEditable((current) => (current ? { ...current, ...toEditableEstimate(loaded) } : current));
                  });
                }}
              />
            ) : null}

            {convertDialogOpen ? (
              <ConvertToInvoiceDialog estimateId={estimateId} estimateNumber={detail.estimateNumber} onClose={() => setConvertDialogOpen(false)} />
            ) : null}

            <p className="mt-2 text-xs text-muted">
              Created {formatDateTime(detail.createdAt)} · Last updated {formatDateTime(detail.updatedAt)}
            </p>

            {pdfError ? (
              <p role="alert" className="workspace-notice" data-kind="error">
                {pdfError}
              </p>
            ) : null}

            {emailSent ? (
              <p role="status" className="workspace-notice" data-kind="success">
                Estimate sent.
              </p>
            ) : null}


            <WorkspaceMetrics
              label="Estimate totals"
              metrics={[
                { label: "Subtotal", value: formatCurrency(detail.subtotal, detail.currency), tone: "lavender" },
                { label: "Tax", value: formatCurrency(detail.taxAmount, detail.currency), tone: "paper" },
                { label: "Total", value: formatCurrency(detail.totalAmount, detail.currency), tone: "peach" },
              ]}
            />
          </>
        }
        editor={
          <DocumentEditorCard
            toolbar={<p className="invoice-edit-kicker !mb-0 !border-0 !pb-0">Edit estimate</p>}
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
                      if (customerError) {
                        setCustomerError(validateField(value, BILL_TO_FIELD));
                      }
                    }}
                    onBlur={() => setCustomerError(validateField(editable.customer, BILL_TO_FIELD))}
                  />
                </div>
                <div className={styles.party}>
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
                  advancedVisible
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

            <DocumentTextFields
              terms={editable.terms}
              notes={editable.notes}
              paymentInstructions={editable.paymentInstructions}
              onChange={(field, value) => setEditable({ ...editable, [field]: value })}
            />

            <div className={styles.actions}>
              <button type="button" onClick={() => void handleSave()} disabled={saveStatus === "saving"}
                className="workspace-button-primary disabled:opacity-50">
                {saveStatus === "saving" ? "Saving…" : "Save"}
              </button>
            </div>

            {saveStatus === "saved" ? (
              <p role="status" className="workspace-notice" data-kind="success">
                Saved.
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

      <div className="invoice-edit-panel document-editor print:hidden" data-tone="peach">
        <EstimateEmailHistorySection key={emailHistoryRefreshKey} estimateId={estimateId} />
      </div>
    </div>
  );
}
