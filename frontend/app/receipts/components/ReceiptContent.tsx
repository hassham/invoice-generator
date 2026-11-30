"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CreateReceiptForm } from "./CreateReceiptForm";
import { ReceiptList } from "./ReceiptList";
import { listByBusiness, Receipt } from "../../lib/receipts";
import { listInvoices, InvoiceListItem } from "../../lib/invoiceList";
import { getBusinessProfile } from "../../lib/business";
import { WorkspaceHeading, WorkspaceState } from "../../components/ui/WorkspaceCollection";

export function ReceiptContent() {
  const searchParams = useSearchParams();
  const businessIdParam = searchParams.get("businessId") || "";
  const [businessId, setBusinessId] = useState(businessIdParam);
  const [businessError, setBusinessError] = useState<string | null>(null);
  const [invoices, setInvoices] = useState<InvoiceListItem[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"list" | "create">("list");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // IG-308: same fix as CreditNoteContent - this page was unreachable without ?businessId= in the
  // URL, including from the unified document list's receipt rows (IG-237). An explicit parameter
  // still wins; otherwise the account's single business is resolved from the profile.
  useEffect(() => {
    if (businessIdParam) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setBusinessId(businessIdParam);
      return;
    }
    let cancelled = false;
    getBusinessProfile()
      .then((profile) => {
        if (!cancelled) {
          setBusinessId(profile.id);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBusinessError("Failed to load your business profile.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [businessIdParam]);

  useEffect(() => {
    if (!businessId) return;

    const load = async () => {
      try {
        setLoading(true);
        setLoadError(null);
        const [receiptData, invoiceData] = await Promise.all([
          listByBusiness(businessId),
          listInvoices({ page: 1, pageSize: 100 }),
        ]);
        setReceipts(receiptData);
        setInvoices(invoiceData.items);
      } catch (error) {
        console.error("Failed to load receipts:", error);
        setLoadError(error instanceof Error ? error.message : "Failed to load receipts.");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [businessId, attempt]);

  const handleSuccess = () => {
    setActiveTab("list");
    listByBusiness(businessId).then(setReceipts).catch(console.error);
  };

  if (!businessId) {
    return businessError ? (
      <WorkspaceState area="receipt" kind="error">{businessError}</WorkspaceState>
    ) : (
      <WorkspaceState area="receipt" kind="loading">Loading receipts...</WorkspaceState>
    );
  }

  return (
    <div>
      <WorkspaceHeading
        area="receipt"
        eyebrow="Workspace / Payments"
        title="Receipts"
        description="Issue formal proof of payment for payments you have recorded."
      />

      <div className="section-tabs">
        <button type="button" aria-pressed={activeTab === "list"} onClick={() => setActiveTab("list")}>
          Receipts{loading || loadError ? "" : ` (${receipts.length})`}
        </button>
        <button type="button" aria-pressed={activeTab === "create"} onClick={() => setActiveTab("create")}>
          Create New
        </button>
      </div>

      {loadError && !loading ? (
        <WorkspaceState area="receipt" kind="error"
          action={<button type="button" onClick={() => setAttempt((current) => current + 1)} className="workspace-button-secondary">Try again</button>}>
          {loadError}
        </WorkspaceState>
      ) : null}

      {!loadError && activeTab === "list" &&
        (loading ? (
          <WorkspaceState area="receipt" kind="loading">Loading receipts...</WorkspaceState>
        ) : receipts.length === 0 ? (
          <WorkspaceState area="receipt" kind="empty">No receipts yet.</WorkspaceState>
        ) : (
          <ReceiptList
            businessId={businessId}
            receipts={receipts}
            onReceiptDeleted={() => listByBusiness(businessId).then(setReceipts).catch(console.error)}
          />
        ))}

      {!loadError && activeTab === "create" && (
        <CreateReceiptForm businessId={businessId} invoices={invoices} onSuccess={handleSuccess} />
      )}
    </div>
  );
}
