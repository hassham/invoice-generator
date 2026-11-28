"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useWorkspaceBusiness } from "../../lib/useWorkspaceBusiness";
import { CreateRecurringScheduleForm } from "./CreateRecurringScheduleForm";
import { RecurringScheduleList } from "./RecurringScheduleList";
import { listRecurringSchedules, RecurringSchedule } from "../../lib/recurring";
import { WorkspaceHeading, WorkspaceState } from "../../components/ui/WorkspaceCollection";

interface Customer {
  id: string;
  name: string;
}

interface Invoice {
  id: string;
  invoiceNumber: string;
}

export function RecurringScheduleContent() {
  const { businessId, error: businessError } = useWorkspaceBusiness();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [schedules, setSchedules] = useState<RecurringSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"list" | "create">("list");

  useEffect(() => {
    if (!businessId) return;

    const loadSchedules = async () => {
      try {
        setLoading(true);
        const data = await listRecurringSchedules(businessId);
        setSchedules(data);
      } catch (error) {
        console.error("Failed to load schedules:", error);
      } finally {
        setLoading(false);
      }
    };

    loadSchedules();
  }, [businessId]);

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
          Schedules ({schedules.length})
        </button>
        <button type="button" aria-pressed={activeTab === "create"} onClick={() => setActiveTab("create")}>
          Create New
        </button>
      </div>

      {activeTab === "list" &&
        (loading ? (
          <WorkspaceState area="recurring" kind="loading">Loading schedules...</WorkspaceState>
        ) : schedules.length === 0 ? (
          <WorkspaceState area="recurring" kind="empty">No recurring schedules yet.</WorkspaceState>
        ) : (
          <RecurringScheduleList
            businessId={businessId}
            schedules={schedules}
            onScheduleUpdated={() => listRecurringSchedules(businessId).then(setSchedules).catch(console.error)}
          />
        ))}

      {activeTab === "create" && (
        <CreateRecurringScheduleForm
          businessId={businessId}
          customers={customers}
          invoices={invoices}
          onSuccess={handleSuccess}
        />
      )}
    </div>
  );
}
