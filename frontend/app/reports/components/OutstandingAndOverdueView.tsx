"use client";

import { useEffect, useState } from "react";
import {
  getOutstandingReport,
  getOverdueReport,
  exportOutstandingInvoicesCsv,
  exportOverdueInvoicesCsv,
  exportOutstandingInvoicesPdf,
  exportOverdueInvoicesPdf,
  OutstandingInvoice,
  OverdueInvoice,
} from "../../lib/dashboard";
import { t, type MessageKey } from "../../lib/messages";
import { downloadExport } from "../lib/downloadExport";
import { WorkspaceCollection, WorkspaceHeading, WorkspaceRowLink, WorkspaceState } from "../../components/ui/WorkspaceCollection";

type ReportType = "outstanding" | "overdue";

interface Invoice extends OutstandingInvoice, OverdueInvoice {}

interface Props {
  type: ReportType;
}

// Text keys per report type. Each type has its own keys so translators can word them separately.
const keysFor: Record<
  ReportType,
  {
    title: MessageKey;
    description: MessageKey;
    loading: MessageKey;
    empty: MessageKey;
    total: MessageKey;
    loadError: MessageKey;
    exportError: MessageKey;
  }
> = {
  outstanding: {
    title: "reports.outstanding.title",
    description: "reports.outstanding.description",
    loading: "reports.outstanding.loading",
    empty: "reports.outstanding.empty",
    total: "reports.outstanding.total",
    loadError: "reports.outstanding.loadError",
    exportError: "reports.outstanding.exportError",
  },
  overdue: {
    title: "reports.overdue.title",
    description: "reports.overdue.description",
    loading: "reports.overdue.loading",
    empty: "reports.overdue.empty",
    total: "reports.overdue.total",
    loadError: "reports.overdue.loadError",
    exportError: "reports.overdue.exportError",
  },
};

export function OutstandingAndOverdueView({ type }: Props) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const keys = keysFor[type];

  useEffect(() => {
    const loadReport = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = type === "outstanding" ? await getOutstandingReport() : await getOverdueReport();
        setInvoices(data as Invoice[]);
      } catch (err) {
        setError(err instanceof Error ? err.message : t(keysFor[type].loadError));
      } finally {
        setLoading(false);
      }
    };

    loadReport();
  }, [type]);

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString + "T00:00:00Z");
    return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      const blob =
        type === "outstanding"
          ? await exportOutstandingInvoicesCsv()
          : await exportOverdueInvoicesCsv();
      downloadExport(blob, `${type}-invoices.csv`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t(keys.exportError));
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    try {
      setExportingPdf(true);
      const blob =
        type === "outstanding"
          ? await exportOutstandingInvoicesPdf()
          : await exportOverdueInvoicesPdf();
      downloadExport(blob, `${type}-invoices.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t(keys.exportError));
    } finally {
      setExportingPdf(false);
    }
  };

  if (loading) {
    return <WorkspaceState area="report" kind="loading">{t(keys.loading)}</WorkspaceState>;
  }

  if (error) {
    return <WorkspaceState area="report" kind="error">{t("reports.error.display", { message: error })}</WorkspaceState>;
  }

  return (
    <div>
      <WorkspaceHeading
        area="report"
        eyebrow={t("reports.eyebrow")}
        title={t(keys.title)}
        description={t(keys.description)}
        actions={invoices.length > 0 ? (
          <>
            <button type="button" onClick={handleExport} disabled={exporting} className="workspace-button-secondary">
              {exporting ? t("reports.export.busy") : t("reports.export.csv")}
            </button>
            <button type="button" onClick={handleExportPdf} disabled={exportingPdf} className="workspace-button-secondary">
              {exportingPdf ? t("reports.export.busy") : t("reports.export.pdf")}
            </button>
          </>
        ) : null}
      />

      {invoices.length === 0 ? (
        <WorkspaceState area="report" kind="empty">{t(keys.empty)}</WorkspaceState>
      ) : (
        <WorkspaceCollection
          area="report"
          title={t(type === "overdue" ? "reports.panel.overdue" : "reports.panel.outstanding")}
          caption="Outstanding and overdue invoices"
          rows={invoices}
          rowKey={(invoice) => invoice.id}
          columns={[
            { key: "invoice", label: t("reports.column.invoice"), render: (invoice) => <span className="font-mono text-[.8125rem] font-bold">{invoice.invoiceNumber}</span> },
            { key: "customer", label: t("reports.column.customer"), render: (invoice) => invoice.customerName },
            { key: "due", label: t("reports.column.dueDate"), render: (invoice) => formatDate(invoice.dueDate) },
            { key: "amount", label: t("reports.column.amountDue"), align: "end", render: (invoice) => formatCurrency(invoice.amountDue, invoice.currency) },
            {
              key: "action", label: t("reports.column.action"), align: "end", render: (invoice) => (
                <WorkspaceRowLink href={`/documents/invoices/${invoice.id}`}>{t("reports.action.view")}</WorkspaceRowLink>
              ),
            },
          ]}
          footer={
            <p className="text-sm text-muted">
              {t(keys.total)}{" "}
              <span className="font-semibold text-ink">
                {t(invoices.length === 1 ? "reports.count.one" : "reports.count.many", { count: invoices.length })}
              </span>
            </p>
          }
        />
      )}
    </div>
  );
}
