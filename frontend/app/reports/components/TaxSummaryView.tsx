"use client";

import { useEffect, useState } from "react";
import {
  getTaxSummary,
  exportTaxSummaryCsv,
  exportTaxSummaryPdf,
  TaxSummary,
} from "../../lib/dashboard";
import { t } from "../../lib/messages";
import { downloadExport } from "../lib/downloadExport";
import { WorkspaceCollection, WorkspaceHeading, WorkspaceMetrics, WorkspaceState } from "../../components/ui/WorkspaceCollection";

export function TaxSummaryView() {
  const [summary, setSummary] = useState<TaxSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    const loadReport = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await getTaxSummary();
        setSummary(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : t("reports.tax.loadError"));
      } finally {
        setLoading(false);
      }
    };

    loadReport();
  }, []);

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
    }).format(amount);
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      const blob = await exportTaxSummaryCsv();
      downloadExport(blob, "tax-summary.csv");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("reports.tax.exportError"));
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    try {
      setExportingPdf(true);
      const blob = await exportTaxSummaryPdf();
      downloadExport(blob, "tax-summary.pdf");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("reports.tax.exportError"));
    } finally {
      setExportingPdf(false);
    }
  };

  if (loading) {
    return <WorkspaceState area="report" kind="loading">{t("reports.tax.loading")}</WorkspaceState>;
  }

  if (error) {
    return <WorkspaceState area="report" kind="error">{t("reports.error.display", { message: error })}</WorkspaceState>;
  }

  if (!summary) {
    return <WorkspaceState area="report" kind="empty">{t("reports.tax.noData")}</WorkspaceState>;
  }

  return (
    <div>
      <WorkspaceHeading
        area="report"
        eyebrow={t("reports.eyebrow")}
        title={t("reports.tax.title")}
        description={t("reports.tax.description")}
        actions={summary.totalTaxCollected > 0 ? (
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

      {summary.totalTaxCollected === 0 ? (
        <WorkspaceState area="report" kind="empty">{t("reports.tax.noneCollected")}</WorkspaceState>
      ) : (
        <>
          <WorkspaceMetrics
            label={t("reports.tax.title")}
            metrics={[
              { label: t("reports.column.taxableAmount"), value: formatCurrency(summary.totalTaxableAmount, summary.currency), tone: "lavender" },
              { label: t("reports.column.taxCollected"), value: formatCurrency(summary.totalTaxCollected, summary.currency), tone: "yellow" },
            ]}
          />

          {summary.taxesByRate.length > 0 && (
            <WorkspaceCollection
              area="report"
              title={t("reports.panel.tax")}
              caption="Tax summary"
              rows={summary.taxesByRate.map((tax, index) => ({ ...tax, key: String(index) }))}
              rowKey={(tax) => tax.key}
              columns={[
                { key: "rate", label: t("reports.column.taxRate"), wide: true, render: (tax) => `${tax.taxRate.toFixed(2)}%` },
                { key: "taxable", label: t("reports.column.taxableAmount"), align: "end", render: (tax) => formatCurrency(tax.taxableAmount, summary.currency) },
                { key: "collected", label: t("reports.column.taxCollected"), align: "end", render: (tax) => formatCurrency(tax.taxCollected, summary.currency) },
              ]}
            />
          )}

          <p className="mt-4 text-sm text-muted">{t("reports.tax.footnote")}</p>
        </>
      )}
    </div>
  );
}
