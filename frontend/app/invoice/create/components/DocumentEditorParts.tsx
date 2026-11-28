import { useId, useRef, type ReactNode } from "react";
import type { FieldValues } from "../lib/invoiceDraft";
import type { InvoiceTotalsResult } from "../lib/invoiceTotals";
import type { LineItem } from "../lib/lineItems";
import { NOTES_FIELD, TERMS_FIELD } from "../lib/supportingContent";
import type { TemplateCustomization } from "../lib/templateCustomization";
import type { Template } from "../lib/templates";
import styles from "./InvoiceCreation.module.css";
import { InvoicePreview } from "./InvoicePreview";
import { TemplateCustomizationPanel } from "./TemplateCustomizationPanel";
import { TemplateSelector } from "./TemplateSelector";
import { TextAreaField } from "./TextAreaField";

/**
 * The pieces New estimate, saved invoice and saved estimate share so they lay out like New invoice:
 * an editor card whose template controls stay folded away, and a live preview beside it.
 */

interface DocumentEditorCardProps {
  toolbar: ReactNode;
  appearanceLabel: string;
  templates: Template[];
  selectedTemplateId: string;
  templatesLoading: boolean;
  templatesError: string | null;
  onTemplateSelect: (templateId: string) => void;
  customization: TemplateCustomization;
  onCustomizationChange: (next: TemplateCustomization) => void;
  children: ReactNode;
}

export function DocumentEditorCard({
  toolbar,
  appearanceLabel,
  templates,
  selectedTemplateId,
  templatesLoading,
  templatesError,
  onTemplateSelect,
  customization,
  onCustomizationChange,
  children,
}: DocumentEditorCardProps) {
  const appearanceId = useId();
  const appearanceRef = useRef<HTMLDetailsElement>(null);

  return (
    <div className={styles.editor}>
      <div className={`${styles.toolbar} ${styles.underHeader}`}>
        {toolbar}
        <a
          href={`#${appearanceId}`}
          onClick={(event) => {
            const appearance = appearanceRef.current;
            if (!appearance || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            appearance.open = true;
            appearance.querySelector("summary")?.focus({ preventScroll: true });
            appearance.scrollIntoView?.({ block: "start" });
          }}
          className="text-sm font-semibold text-ink underline underline-offset-4"
        >
          Change template
        </a>
      </div>
      <div className={styles.body}>
        {children}
        <details ref={appearanceRef} id={appearanceId} className={styles.design}>
          <summary>{appearanceLabel}</summary>
          <div role="region" aria-label={appearanceLabel} className="mt-4">
            <TemplateSelector
              templates={templates}
              selectedTemplateId={selectedTemplateId}
              loading={templatesLoading}
              error={templatesError}
              onSelect={onTemplateSelect}
            />
            <TemplateCustomizationPanel customization={customization} onChange={onCustomizationChange} />
          </div>
        </details>
      </div>
    </div>
  );
}

interface DocumentTextFieldsProps {
  terms: string;
  notes: string;
  paymentInstructions: string;
  onChange: (field: "terms" | "notes" | "paymentInstructions", value: string) => void;
}

/** Terms, notes and the single free-text payment instructions field a saved document stores. */
export function DocumentTextFields({ terms, notes, paymentInstructions, onChange }: DocumentTextFieldsProps) {
  const paymentInstructionsId = useId();

  return (
    <fieldset className="mt-6 border-t border-border pt-4">
      <legend className="font-display text-lg font-bold text-ink">Notes and terms</legend>
      <div className="mt-2 flex flex-col gap-3">
        <TextAreaField field={TERMS_FIELD} value={terms} rows={3} onChange={(_name, value) => onChange("terms", value)} onBlur={() => {}} />
        <TextAreaField field={NOTES_FIELD} value={notes} rows={3} onChange={(_name, value) => onChange("notes", value)} onBlur={() => {}} />
        <div className="flex flex-col gap-1">
          <label htmlFor={paymentInstructionsId} className="text-sm font-medium text-ink">
            Payment Instructions
          </label>
          <textarea
            id={paymentInstructionsId}
            value={paymentInstructions}
            onChange={(event) => onChange("paymentInstructions", event.target.value)}
            rows={3}
            className="rounded-md border border-border px-3 py-2 text-sm text-ink"
          />
        </div>
      </div>
    </fieldset>
  );
}

interface DocumentPreviewPaneProps {
  documentName: "Invoice" | "Estimate";
  templates: Template[];
  templateId: string;
  header: FieldValues;
  currency: string;
  seller: string;
  customer: string;
  shipTo: string;
  lineItems: LineItem[];
  totals: InvoiceTotalsResult;
  notes: string;
  terms: string;
  paymentInstructions: string;
  templateCustomization: TemplateCustomization;
}

export function DocumentPreviewPane({ documentName, templates, templateId, notes, terms, paymentInstructions, ...preview }: DocumentPreviewPaneProps) {
  const template = templates.find((candidate) => candidate.id === templateId);

  return (
    <>
      <div className={styles.previewLabel}>
        <p>Live {documentName.toLowerCase()} preview</p>
        {template ? <p className="text-sm text-muted">{template.name} template</p> : null}
      </div>
      <InvoicePreview
        {...preview}
        documentName={documentName}
        dueDateLabel={documentName === "Estimate" ? "Expiry date" : "Due date"}
        templateCode={template?.templateCode ?? ""}
        supportingContent={{ notes, terms, customInstructions: paymentInstructions, paymentInstructions: {} }}
        logo={null}
      />
    </>
  );
}
