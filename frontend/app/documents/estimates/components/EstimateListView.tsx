"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { listEstimates, type EstimateListItem } from "../../../lib/estimate";
import { StatusBadge, toneForInvoiceStatus } from "../../../components/ui/StatusBadge";
import {
  WorkspaceCollection, WorkspaceCreateLink, WorkspaceHeading, WorkspaceRecordName, WorkspaceRowLink, WorkspaceState,
} from "../../../components/ui/WorkspaceCollection";

type LoadState = "loading" | "loaded" | "error";

function formatCurrency(amount: number, currency: string): string {
  return `${currency} ${amount.toFixed(2)}`;
}

/**
 * IG-220: deliberately minimal for this first Story - no search/status filter/sort UI yet
 * (EstimateListQuery's own doc comment calls this out as a scope boundary, not an oversight).
 * Enough to find and open a saved estimate, matching this Story's "distinguished... on screen" AC.
 */
export function EstimateListView() {
  const [state, setState] = useState<LoadState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<EstimateListItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    listEstimates()
      .then((result) => {
        if (!cancelled) {
          setItems(result.items);
          setState("loaded");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load your estimates.");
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
        area="estimate"
        eyebrow="Workspace / Billing"
        title="Estimates"
        description="Quote the work, send it for approval, then turn it into an invoice."
        actions={<WorkspaceCreateLink href="/estimate/create">New Estimate</WorkspaceCreateLink>}
      />

      {state === "loading" ? <WorkspaceState area="estimate" kind="loading">Loading estimates…</WorkspaceState> : null}

      {state === "error" ? <WorkspaceState area="estimate" kind="error">{error}</WorkspaceState> : null}

      {state === "loaded" && items.length === 0 ? <WorkspaceState area="estimate" kind="empty">No estimates yet.</WorkspaceState> : null}

      {state === "loaded" && items.length > 0 ? (
        <WorkspaceCollection
          area="estimate"
          title="Estimate register"
          caption="Estimates"
          note={`${items.length} saved ${items.length === 1 ? "estimate" : "estimates"}`}
          rows={items}
          rowKey={(item) => item.id}
          columns={[
            { key: "number", label: "Estimate", render: (item) => <WorkspaceRecordName area="estimate"><Link href={`/documents/estimates/${item.id}`} className="font-mono text-[.8125rem] underline-offset-4 hover:underline">{item.estimateNumber}</Link></WorkspaceRecordName> },
            { key: "customer", label: "Customer", render: (item) => item.customerName },
            { key: "status", label: "Status", render: (item) => <StatusBadge tone={toneForInvoiceStatus(item.status)} label={item.status} /> },
            { key: "issued", label: "Issue date", render: (item) => item.issueDate },
            { key: "total", label: "Total", align: "end", render: (item) => formatCurrency(item.totalAmount, item.currency) },
            {
              key: "actions", label: "Actions", align: "end", render: (item) => (
                <WorkspaceRowLink href={`/documents/estimates/${item.id}`}>
                  View<span className="sr-only"> estimate {item.estimateNumber}</span>
                </WorkspaceRowLink>
              ),
            },
          ]}
        />
      ) : null}
    </div>
  );
}
