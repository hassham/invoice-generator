"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CreateCreditNoteForm } from "./CreateCreditNoteForm";
import { CreditNoteList } from "./CreditNoteList";
import { listByBusiness, CreditNote } from "../../lib/creditNotes";
import { listInvoices, InvoiceListItem } from "../../lib/invoiceList";
import { getBusinessProfile } from "../../lib/business";
import { WorkspaceHeading, WorkspaceState } from "../../components/ui/WorkspaceCollection";

export function CreditNoteContent() {
  const searchParams = useSearchParams();
  const businessIdParam = searchParams.get("businessId") || "";
  const [businessId, setBusinessId] = useState(businessIdParam);
  const [businessError, setBusinessError] = useState<string | null>(null);
  const [invoices, setInvoices] = useState<InvoiceListItem[]>([]);
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"list" | "create">("list");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // IG-308: this page used to render "Business context required" unless the caller happened to
  // put ?businessId= in the URL, which made it unreachable from anywhere that does not already
  // know the id - including the unified document list's credit note rows (IG-237). Every account
  // has exactly one business today, so the id is resolved from the profile when it is absent;
  // an explicit parameter still wins, which is what multi-business (IG-211) will need.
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
        const [creditNoteData, invoiceData] = await Promise.all([
          listByBusiness(businessId),
          listInvoices({ page: 1, pageSize: 100 }),
        ]);
        setCreditNotes(creditNoteData);
        setInvoices(invoiceData.items);
      } catch (error) {
        console.error("Failed to load credit notes:", error);
        setLoadError(error instanceof Error ? error.message : "Failed to load credit notes.");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [businessId, attempt]);

  const handleSuccess = () => {
    setActiveTab("list");
    listByBusiness(businessId).then(setCreditNotes).catch(console.error);
  };

  if (!businessId) {
    return businessError ? (
      <WorkspaceState area="credit" kind="error">{businessError}</WorkspaceState>
    ) : (
      <WorkspaceState area="credit" kind="loading">Loading credit notes...</WorkspaceState>
    );
  }

  return (
    <div>
      <WorkspaceHeading
        area="credit"
        eyebrow="Workspace / Billing"
        title="Credit Notes"
        description="Create and manage credit notes for your invoices."
      />

      <div className="section-tabs">
        <button type="button" aria-pressed={activeTab === "list"} onClick={() => setActiveTab("list")}>
          Credit Notes{loading || loadError ? "" : ` (${creditNotes.length})`}
        </button>
        <button type="button" aria-pressed={activeTab === "create"} onClick={() => setActiveTab("create")}>
          Create New
        </button>
      </div>

      {loadError && !loading ? (
        <WorkspaceState area="credit" kind="error"
          action={<button type="button" onClick={() => setAttempt((current) => current + 1)} className="workspace-button-secondary">Try again</button>}>
          {loadError}
        </WorkspaceState>
      ) : null}

      {!loadError && activeTab === "list" &&
        (loading ? (
          <WorkspaceState area="credit" kind="loading">Loading credit notes...</WorkspaceState>
        ) : creditNotes.length === 0 ? (
          <WorkspaceState area="credit" kind="empty">No credit notes yet.</WorkspaceState>
        ) : (
          <CreditNoteList
            businessId={businessId}
            creditNotes={creditNotes}
            onCreditNoteDeleted={() => listByBusiness(businessId).then(setCreditNotes).catch(console.error)}
          />
        ))}

      {!loadError && activeTab === "create" && (
        <CreateCreditNoteForm businessId={businessId} invoices={invoices} onSuccess={handleSuccess} />
      )}
    </div>
  );
}
