"use client";

import { useEffect, useState } from "react";
import {
  getRevenueReport,
  RevenueReport,
  exportRevenueReportCsv,
  exportRevenueReportPdf,
} from "../../lib/dashboard";
import { t, type MessageKey } from "../../lib/messages";
import { downloadExport } from "../lib/downloadExport";
import { WorkspaceCollection, WorkspaceHeading, WorkspaceState } from "../../components/ui/WorkspaceCollection";

const periodLabelKeys: Record<"month" | "quarter" | "year", MessageKey> = {
  month: "reports.revenue.byMonth",
  quarter: "reports.revenue.byQuarter",
  year: "reports.revenue.byYear",
};

export function RevenueReportView() {
  const [periodType, setPeriodType] = useState<"month" | "quarter" | "year">("month");
  const [report, setReport] = useState<RevenueReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [startDate, setStartDate] = useState<string>();
  const [endDate, setEndDate] = useState<string>();

  useEffect(() => {
    const loadReport = async () => {
      try {
        setLoading(true);
        setError(null);

        const today = new Date();
        const year = today.getFullYear();
        const month = today.getMonth();

        let start: string | undefined;
        let end: string | undefined;

        if (periodType === "month") {
          start = `${year}-${String(month + 1).padStart(2, "0")}-01`;
          const lastDay = new Date(year, month + 1, 0).getDate();
          end = `${year}-${String(month + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
        } else if (periodType === "quarter") {
          const quarter = Math.floor(month / 3);
          const quarterStart = quarter * 3;
          start = `${year}-${String(quarterStart + 1).padStart(2, "0")}-01`;
          const quarterEndMonth = quarterStart + 2;
          const lastDay = new Date(year, quarterEndMonth + 1, 0).getDate();
          end = `${year}-${String(quarterEndMonth + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
        } else if (periodType === "year") {
          start = `${year}-01-01`;
          end = `${year}-12-31`;
        }

        setStartDate(start);
        setEndDate(end);

        const data = await getRevenueReport(periodType, start, end);
        setReport(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : t("reports.revenue.loadError"));
      } finally {
        setLoading(false);
      }
    };

    loadReport();
  }, [periodType]);

  const handleExport = async () => {
    try {
      setExporting(true);
      const blob = await exportRevenueReportCsv(periodType, startDate, endDate);
      downloadExport(blob, `revenue-report-${periodType}.csv`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("reports.revenue.exportError"));
    } finally {
      setExporting(false);
    }
  };

  // IG-275: the same period and dates the table above was built from, so the PDF cannot disagree
  // with what is on screen.
  const handleExportPdf = async () => {
    try {
      setExportingPdf(true);
      const blob = await exportRevenueReportPdf(periodType, startDate, endDate);
      downloadExport(blob, `revenue-report-${periodType}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("reports.revenue.exportError"));
    } finally {
      setExportingPdf(false);
    }
  };

  if (loading) {
    return <WorkspaceState area="report" kind="loading">{t("reports.revenue.loading")}</WorkspaceState>;
  }

  if (error) {
    return <WorkspaceState area="report" kind="error">{t("reports.error.display", { message: error })}</WorkspaceState>;
  }

  if (!report) {
    return <WorkspaceState area="report" kind="empty">{t("reports.revenue.noData")}</WorkspaceState>;
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: report.currency,
    }).format(amount);
  };

  return (
    <div>
      <WorkspaceHeading
        area="report"
        eyebrow={t("reports.eyebrow")}
        title={t("reports.revenue.title")}
        description={t("reports.revenue.subtitle", { period: periodType })}
        actions={<>
            <button type="button" onClick={handleExport} disabled={exporting} className="workspace-button-secondary">
              {exporting ? t("reports.export.busy") : t("reports.export.csv")}
            </button>
            <button type="button" onClick={handleExportPdf} disabled={exportingPdf} className="workspace-button-secondary">
              {exportingPdf ? t("reports.export.busy") : t("reports.export.pdf")}
            </button>
          </>}
      />

      <div className="section-tabs">
        {(["month", "quarter", "year"] as const).map((period) => (
          <button key={period} type="button" aria-pressed={periodType === period} onClick={() => setPeriodType(period)}>
            {t(periodLabelKeys[period])}
          </button>
        ))}
      </div>

      <WorkspaceCollection
        area="report"
        title={t("reports.panel.revenue")}
        caption="Revenue report"
        rows={report.periods}
        rowKey={(period) => period.period}
        columns={[
          { key: "period", label: t("reports.column.period"), render: (period) => period.period },
          { key: "revenue", label: t("reports.column.revenue"), align: "end", render: (period) => formatCurrency(period.revenue) },
        ]}
      />

      {report.periods.every((p) => p.revenue === 0) && (
        <WorkspaceState area="report" kind="empty">{t("reports.revenue.empty")}</WorkspaceState>
      )}
    </div>
  );
}
