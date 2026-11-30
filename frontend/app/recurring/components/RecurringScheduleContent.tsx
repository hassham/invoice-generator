"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useWorkspaceBusiness } from "../../lib/useWorkspaceBusiness";
import { CreateRecurringScheduleForm } from "./CreateRecurringScheduleForm";
import { RecurringScheduleList } from "./RecurringScheduleList";
import { listRecurringSchedules, RecurringSchedule } from "../../lib/recurring";
import { WorkspaceHeading, WorkspaceState } from "../../components/ui/WorkspaceCollection";
import { listCustomers, type Customer } from "../../lib/customers";

interface CustomerLoad {
  businessId: string;
  items: Customer[] | null;
  error: string | null;
}

export function RecurringScheduleContent() {
  const { businessId, error: businessError } = useWorkspaceBusiness();
  const [customerLoad, setCustomerLoad] = useState<CustomerLoad | null>(null);
  const [customerAttempt, setCustomerAttempt] = useState(0);
  const [schedules, setSchedules] = useState<RecurringSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"list" | "create">("list");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [scheduleAttempt, setScheduleAttempt] = useState(0);

  useEffect(() => {
    if (!businessId) return;

    const loadSchedules = async () => {
      try {
        setLoading(true);
        setLoadError(null);
        const data = await listRecurringSchedules(businessId);
        setSchedules(data);
      } catch (error) {
        console.error("Failed to load schedules:", error);
        setLoadError(error instanceof Error ? error.message : "Failed to load recurring schedules.");
      } finally {
        setLoading(false);
      }
    };

    loadSchedules();
  }, [businessId, scheduleAttempt]);

  // Archived customers are included so older schedules can still be named.
  useEffect(() => {
    if (!businessId) return;
    let cancelled = false;
    listCustomers(true, businessId).then(
      (items) => { if (!cancelled) setCustomerLoad({ businessId, items, error: null }); },
      (error) => {
        if (!cancelled) {
          setCustomerLoad({ businessId, items: null, error: error instanceof Error ? error.message : "Failed to load customers." });
        }
      },
    );
    return () => { cancelled = true; };
  }, [businessId, customerAttempt]);

  // A list loaded for a previously selected business is never shown for the current one.
  const currentCustomers = customerLoad?.businessId === businessId ? customerLoad : null;

  const retryCustomers = () => {
    setCustomerLoad(null);
    setCustomerAttempt((attempt) => attempt + 1);
  };

  const handleSuccess = () => {
    if (!businessId) return;
    setActiveTab("list");
    listRecurringSchedules(businessId).then(setSchedules).catch(console.error);
  };

  if (!businessId) {
    return businessError ? (
      <WorkspaceState area="recurring" kind="error">{businessError} <Link href="/businesses" className="font-semibold underline">Manage businesses</Link></WorkspaceState>
    ) : (
      <WorkspaceState area="recurring" kind="loading">Loading your business…</WorkspaceState>
    );
  }

  return (
    <div>
      <WorkspaceHeading
        area="recurring"
        eyebrow="Workspace / Automation"
        title="Recurring Schedules"
        description="Manage recurring invoice schedules for your business."
      />

      <div className="section-tabs">
        <button type="button" aria-pressed={activeTab === "list"} onClick={() => setActiveTab("list")}>
          Schedules{loading || loadError ? "" : ` (${schedules.length})`}
        </button>
        <button type="button" aria-pressed={activeTab === "create"} onClick={() => setActiveTab("create")}>
          Create New
        </button>
      </div>

      {activeTab === "list" &&
        (loading ? (
          <WorkspaceState area="recurring" kind="loading">Loading schedules...</WorkspaceState>
        ) : loadError ? (
          <WorkspaceState area="recurring" kind="error"
            action={<button type="button" onClick={() => setScheduleAttempt((attempt) => attempt + 1)} className="workspace-button-secondary">Try again</button>}>
            {loadError}
          </WorkspaceState>
        ) : schedules.length === 0 ? (
          <WorkspaceState area="recurring" kind="empty">No recurring schedules yet.</WorkspaceState>
        ) : (
          <RecurringScheduleList
            businessId={businessId}
            schedules={schedules}
            customers={currentCustomers?.items ?? null}
            customersLoading={!currentCustomers}
            onScheduleUpdated={() => listRecurringSchedules(businessId).then(setSchedules).catch(console.error)}
          />
        ))}

      {activeTab === "create" && (
        <CreateRecurringScheduleForm
          key={businessId}
          businessId={businessId}
          customers={currentCustomers?.items ?? null}
          customersError={currentCustomers?.error ?? null}
          onRetryCustomers={retryCustomers}
          onSuccess={handleSuccess}
        />
      )}
    </div>
  );
}
