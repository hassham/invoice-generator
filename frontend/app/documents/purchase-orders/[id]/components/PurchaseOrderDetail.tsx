"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getBusinessProfile } from "../../../../lib/business";
import {
  downloadPurchaseOrderPdf,
  getPurchaseOrder,
  type PurchaseOrder,
} from "../../../../lib/purchaseOrders";
import {
  WorkspaceCollection, WorkspaceHeading, WorkspaceMetrics, WorkspacePanel, WorkspaceState,
} from "../../../../components/ui/WorkspaceCollection";

type LoadState = "loading" | "loaded" | "error";

function formatCurrency(amount: number, currency: string): string {
  return `${currency} ${amount.toFixed(2)}`;
}

/**
 * IG-236/IG-292: leads with an explicit "Purchase Order" document type rather than relying on the
 * number prefix alone, so this page cannot be mistaken for an invoice or estimate detail view.
 */
export function PurchaseOrderDetail({ purchaseOrderId }: { purchaseOrderId: string }) {
  const [state, setState] = useState<LoadState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [purchaseOrder, setPurchaseOrder] = useState<PurchaseOrder | null>(null);
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getBusinessProfile()
      .then((profile) => {
        if (!cancelled) {
          setBusinessId(profile.id);
        }
        return getPurchaseOrder(profile.id, purchaseOrderId);
      })
      .then((result) => {
        if (!cancelled) {
          setPurchaseOrder(result);
          setState("loaded");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load this purchase order.");
          setState("error");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [purchaseOrderId]);

  if (state === "loading") {
    return <WorkspaceState area="order" kind="loading">Loading purchase order…</WorkspaceState>;
  }

  if (state === "error") {
    return (
      <WorkspaceState area="order" kind="error"
        action={<Link href="/documents/purchase-orders" className="workspace-button-secondary">Back to purchase orders</Link>}>
        {error}
      </WorkspaceState>
    );
  }

  if (!purchaseOrder) {
    return null;
  }

  const handleDownload = async () => {
    if (!businessId) {
      return;
    }

    setDownloading(true);
    setDownloadError(null);
    try {
      await downloadPurchaseOrderPdf(businessId, purchaseOrder.id, purchaseOrder.poNumber);
    } catch (err: unknown) {
      setDownloadError(err instanceof Error ? err.message : "Failed to download this purchase order.");
    } finally {
      setDownloading(false);
    }
  };

  const money = (amount: number) => formatCurrency(amount, purchaseOrder.currency);
  const facts = [
    ["Supplier", purchaseOrder.supplierName],
    ["Ordered by", purchaseOrder.businessName],
    ["Issue date", purchaseOrder.issueDate],
    ["Required by", purchaseOrder.dueDate],
    ...(purchaseOrder.reference ? [["Reference", purchaseOrder.reference]] : []),
  ];
  const written = [
    ["Delivery instructions", purchaseOrder.deliveryInstructions],
    ["Notes", purchaseOrder.notes],
    ["Terms", purchaseOrder.terms],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));

  return (
    <article>
      <WorkspaceHeading
        area="order"
        eyebrow="Workspace / Purchasing"
        title={purchaseOrder.poNumber}
        back={{ href: "/documents/purchase-orders", label: "Back to purchase orders" }}
        description={<span className="inline-block rounded-full border border-ink bg-yellow px-2.5 py-0.5 text-xs font-bold text-ink">Purchase Order</span>}
        actions={
          <button type="button" onClick={handleDownload} disabled={downloading} className="workspace-button-primary min-h-11">
            {downloading ? "Preparing…" : "Download PDF"}
          </button>
        }
      />

      {downloadError ? <p role="alert" className="workspace-notice" data-kind="error">{downloadError}</p> : null}

      <WorkspaceMetrics
        label="Purchase order totals"
        metrics={[
          { label: "Subtotal", value: money(purchaseOrder.subtotal), tone: "lavender" },
          { label: "Tax", value: money(purchaseOrder.taxAmount), tone: "paper" },
          { label: "Total", value: money(purchaseOrder.totalAmount), tone: "mint" },
        ]}
      />

      <WorkspacePanel area="order" title="Order details">
        <dl className="record-facts">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="record-fact-label">{label}</dt>
              <dd className="record-fact-value">{value}</dd>
            </div>
          ))}
        </dl>
      </WorkspacePanel>

      <WorkspaceCollection
        area="order"
        title="Items ordered"
        caption="Items ordered"
        rows={purchaseOrder.items.map((item, index) => ({ ...item, key: String(index) }))}
        rowKey={(item) => item.key}
        columns={[
          { key: "description", label: "Description", wide: true, render: (item) => item.description },
          { key: "quantity", label: "Qty", align: "end", render: (item) => `${item.quantity}${item.unit ? ` ${item.unit}` : ""}` },
          { key: "price", label: "Unit price", align: "end", render: (item) => money(item.unitPrice) },
          { key: "total", label: "Line total", align: "end", render: (item) => money(item.lineTotal) },
        ]}
      />

      {written.map(([title, body]) => (
        <WorkspacePanel key={title} area="order" title={title}>
          <p className="whitespace-pre-wrap text-sm text-ink">{body}</p>
        </WorkspacePanel>
      ))}
    </article>
  );
}
