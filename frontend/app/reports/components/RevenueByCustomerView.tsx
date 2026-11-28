"use client";

import { useEffect, useState } from "react";
import {
  getRevenueByCustomer,
  exportRevenueByCustomerCsv,
  exportRevenueByCustomerPdf,
  RevenueByCustomer,
} from "../../lib/dashboard";
import { t } from "../../lib/messages";
import { downloadExport } from "../lib/downloadExport";
import { WorkspaceCollection, WorkspaceHeading, WorkspaceState } from "../../components/ui/WorkspaceCollection";

export function RevenueByCustomerView() {
  const [customers, setCustomers] = useState<RevenueByCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    const loadReport = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await getRevenueByCustomer();
        setCustomers(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : t("reports.byCustomer.loadError"));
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

  const totalRevenue = customers.reduce((sum, c) => sum + c.revenue, 0);

  const handleExport = async () => {
    try {
      setExporting(true);
      const blob = await exportRevenueByCustomerCsv();
      downloadExport(blob, "revenue-by-customer.csv");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("reports.byCustomer.exportError"));
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    try {
      setExportingPdf(true);
      const blob = await exportRevenueByCustomerPdf();
      downloadExport(blob, "revenue-by-customer.pdf");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("reports.byCustomer.exportError"));
    } finally {
      setExportingPdf(false);
    }
  };

  if (loading) {
    return <WorkspaceState area="report" kind="loading">{t("reports.byCustomer.loading")}</WorkspaceState>;
  }

  if (error) {
    return <WorkspaceState area="report" kind="error">{t("reports.error.display", { message: error })}</WorkspaceState>;
  }

  return (
    <div>
      <WorkspaceHeading
        area="report"
        eyebrow={t("reports.eyebrow")}
        title={t("reports.byCustomer.title")}
        description={t("reports.byCustomer.description")}
        actions={customers.length > 0 ? (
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

      {customers.length === 0 ? (
        <WorkspaceState area="report" kind="empty">{t("reports.byCustomer.empty")}</WorkspaceState>
      ) : (
        <WorkspaceCollection
          area="report"
          title={t("reports.panel.customers")}
          caption="Revenue by customer"
          rows={customers}
          rowKey={(customer) => customer.customerId}
          columns={[
            { key: "customer", label: t("reports.column.customer"), render: (customer) => customer.customerName },
            { key: "revenue", label: t("reports.column.revenue"), align: "end", render: (customer) => formatCurrency(customer.revenue, customer.currency) },
          ]}
          footer={
            <div className="flex flex-wrap justify-between gap-3 font-bold text-ink">
              <span>{t("reports.byCustomer.total")}</span>
              <span className="font-mono text-lg tabular-nums">{formatCurrency(totalRevenue, customers[0]?.currency || "USD")}</span>
            </div>
          }
        />
      )}
    </div>
  );
}
