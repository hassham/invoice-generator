"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  getCombinedCustomers,
  getCombinedOutstanding,
  getCombinedOverdue,
  getCombinedRevenue,
  getCombinedTax,
  type CombinedCustomers,
  type CombinedInvoiceList,
  type CombinedRevenue,
  type CombinedTax,
  type CurrencyAmount,
} from "../../lib/combinedReports";
import { t } from "../../lib/messages";
import { WorkspaceHeading, WorkspacePanel, WorkspaceState } from "../../components/ui/WorkspaceCollection";

interface CombinedData {
  revenue: CombinedRevenue;
  outstanding: CombinedInvoiceList;
  overdue: CombinedInvoiceList;
  customers: CombinedCustomers;
  tax: CombinedTax;
}

/** Local calendar date as YYYY-MM-DD. */
function isoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function formatMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
}

function TotalsByCurrency({ totals }: { totals: CurrencyAmount[] }) {
  if (totals.length === 0) {
    return <p className="text-sm text-muted">{t("combined.none")}</p>;
  }
  return (
    <ul className="mt-2 flex flex-wrap gap-3">
      {totals.map((total) => (
        <li key={total.currency} className="rounded-xl border border-ink bg-yellow px-3 py-2 font-mono text-xl font-bold tabular-nums text-ink">
          {formatMoney(total.amount, total.currency)}
        </li>
      ))}
    </ul>
  );
}

/**
 * IG-242: every business the user can access, with its figures labelled by business and currency, and
 * totals shown per currency only. The per-business sections show the same figures as each business's own
 * report, because they come from the same server calculation.
 */
export function CombinedReportsView() {
  const [data, setData] = useState<CombinedData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const now = new Date();
    const startDate = isoDate(new Date(now.getFullYear(), now.getMonth(), 1));
    const endDate = isoDate(now);

    Promise.all([
      getCombinedRevenue(startDate, endDate),
      getCombinedOutstanding(),
      getCombinedOverdue(),
      getCombinedCustomers(startDate, endDate),
      getCombinedTax(startDate, endDate),
    ])
      .then(([revenue, outstanding, overdue, customers, tax]) => {
        if (!cancelled) setData({ revenue, outstanding, overdue, customers, tax });
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : t("combined.error"));
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return <WorkspaceState area="report" kind="error">{error}</WorkspaceState>;
  }

  if (!data) {
    return <WorkspaceState area="report" kind="loading">{t("combined.loading")}</WorkspaceState>;
  }

  if (data.revenue.businesses.length === 0) {
    return <WorkspaceState area="report" kind="empty">{t("combined.noBusinesses")}</WorkspaceState>;
  }

  return (
    <div>
      <WorkspaceHeading
        area="report"
        eyebrow={t("reports.eyebrow")}
        title={t("combined.title")}
        description={t("combined.intro")}
        actions={<Link href="/reports" className="workspace-button-secondary">{t("combined.backToRevenue")}</Link>}
      />

      <WorkspacePanel area="report" title={`${t("combined.revenue.heading")} · ${t("combined.period")}`}>
        <h3 className="record-fact-label">{t("combined.totals")}</h3>
        <TotalsByCurrency totals={data.revenue.totalsByCurrency.map((total) => ({ currency: total.currency, amount: total.total }))} />
        <ul className="ledger-list mt-4">
          {data.revenue.businesses.map((business) => (
            <li key={business.businessId}>
              <span>{business.businessName}</span>
              <span>{formatMoney(business.total, business.currency)}</span>
            </li>
          ))}
        </ul>
      </WorkspacePanel>

      {[
        { id: "outstanding", heading: t("combined.outstanding.heading"), list: data.outstanding },
        { id: "overdue", heading: t("combined.overdue.heading"), list: data.overdue },
      ].map(({ id, heading, list }) => (
        <WorkspacePanel area="report" key={id} title={heading}>
          <h3 className="record-fact-label">{t("combined.totals")}</h3>
          <TotalsByCurrency totals={list.amountDueByCurrency} />
          <div className="mt-4 space-y-4">
            {list.businesses.map((business) => (
              <div key={business.businessId}>
                <h3 className="border-b border-ink pb-1 font-display text-base font-bold text-ink">{business.businessName}</h3>
                {business.invoices.length === 0 ? (
                  <p className="mt-2 text-sm text-muted">{t("combined.none")}</p>
                ) : (
                  <ul className="ledger-list">
                    {business.invoices.map((invoice) => (
                      <li key={invoice.id}>
                        <span>{invoice.invoiceNumber} · {invoice.customerName}</span>
                        <span>{formatMoney(invoice.amountDue, invoice.currency)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </WorkspacePanel>
      ))}

      <WorkspacePanel area="report" title={`${t("combined.customers.heading")} · ${t("combined.period")}`}>
        <h3 className="record-fact-label">{t("combined.totals")}</h3>
        <TotalsByCurrency totals={data.customers.revenueByCurrency} />
        <div className="mt-4 space-y-4">
          {data.customers.businesses.map((business) => (
            <div key={business.businessId}>
              <h3 className="border-b border-ink pb-1 font-display text-base font-bold text-ink">{business.businessName}</h3>
              {business.customers.length === 0 ? (
                <p className="mt-2 text-sm text-muted">{t("combined.none")}</p>
              ) : (
                <ul className="ledger-list">
                  {business.customers.map((customer) => (
                    <li key={customer.customerId}>
                      <span>{customer.customerName}</span>
                      <span>{formatMoney(customer.revenue, customer.currency)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </WorkspacePanel>

      <WorkspacePanel area="report" title={`${t("combined.tax.heading")} · ${t("combined.period")}`}>
        <h3 className="record-fact-label">{t("combined.totals")}</h3>
        <TotalsByCurrency totals={data.tax.taxCollectedByCurrency} />
        <ul className="ledger-list mt-4">
          {data.tax.businesses.map((business) => (
            <li key={business.businessId}>
              <span>{business.businessName}</span>
              <span>{formatMoney(business.summary.totalTaxCollected, business.summary.currency)}</span>
            </li>
          ))}
        </ul>
      </WorkspacePanel>
    </div>
  );
}
