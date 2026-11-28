"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getBusinessProfile } from "../../../lib/business";
import { listPurchaseOrders, type PurchaseOrder } from "../../../lib/purchaseOrders";
import {
  WorkspaceCollection, WorkspaceCreateLink, WorkspaceHeading, WorkspaceRecordName, WorkspaceRowLink, WorkspaceState,
} from "../../../components/ui/WorkspaceCollection";

type LoadState = "loading" | "loaded" | "error";

function formatCurrency(amount: number, currency: string): string {
  return `${currency} ${amount.toFixed(2)}`;
}

/**
 * IG-236/IG-292: a purchase order is a supplier-facing document, so this list says "Supplier"
 * rather than "Customer" and badges every row with its document type - the AC is that a purchase
 * order is never mistaken for an invoice or an estimate at a glance.
 */
export function PurchaseOrderListView() {
  const [state, setState] = useState<LoadState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<PurchaseOrder[]>([]);

  useEffect(() => {
    let cancelled = false;
    getBusinessProfile()
      .then((profile) => listPurchaseOrders(profile.id))
      .then((result) => {
        if (!cancelled) {
          setItems(result);
          setState("loaded");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load your purchase orders.");
          setState("error");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <WorkspaceHeading
        area="order"
        eyebrow="Workspace / Purchasing"
        title="Purchase Orders"
        description="Orders you have placed with your suppliers. These are separate from the invoices you send to your customers, and use their own numbering sequence."
        actions={<WorkspaceCreateLink href="/documents/purchase-orders/new">New purchase order</WorkspaceCreateLink>}
      />

      {state === "loading" ? <WorkspaceState area="order" kind="loading">Loading purchase orders…</WorkspaceState> : null}

      {state === "error" ? <WorkspaceState area="order" kind="error">{error}</WorkspaceState> : null}

      {state === "loaded" && items.length === 0 ? (
        <WorkspaceState area="order" kind="empty">
          No purchase orders yet.{" "}
          <Link href="/documents/purchase-orders/new" className="workspace-link">
            Raise your first purchase order
          </Link>
          .
        </WorkspaceState>
      ) : null}

      {state === "loaded" && items.length > 0 ? (
        <WorkspaceCollection
          area="order"
          title="Supplier orders"
          caption="Purchase orders"
          note={`${items.length} ${items.length === 1 ? "order" : "orders"}`}
          rows={items}
          rowKey={(item) => item.id}
          columns={[
            { key: "number", label: "Purchase order", render: (item) => <WorkspaceRecordName area="order"><Link href={`/documents/purchase-orders/${item.id}`} className="font-mono text-[.8125rem] underline-offset-4 hover:underline">{item.poNumber}</Link></WorkspaceRecordName> },
            { key: "type", label: "Type", render: () => <span className="inline-block whitespace-nowrap rounded-full border border-ink bg-yellow px-2.5 py-0.5 text-xs font-bold text-ink">Purchase Order</span> },
            { key: "supplier", label: "Supplier", render: (item) => item.supplierName },
            { key: "issued", label: "Issue date", render: (item) => item.issueDate },
            { key: "total", label: "Total", align: "end", render: (item) => formatCurrency(item.totalAmount, item.currency) },
            {
              key: "actions", label: "Actions", align: "end", render: (item) => (
                <WorkspaceRowLink href={`/documents/purchase-orders/${item.id}`}>
                  View<span className="sr-only"> {item.poNumber}</span>
                </WorkspaceRowLink>
              ),
            },
          ]}
        />
      ) : null}
    </div>
  );
}
