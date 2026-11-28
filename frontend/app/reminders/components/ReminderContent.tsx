"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useWorkspaceBusiness } from "../../lib/useWorkspaceBusiness";
import { ReminderRuleList } from "./ReminderRuleList";
import { listReminderRules, initializeDefaultReminderRules, ReminderRule } from "../../lib/reminders";
import { WorkspaceHeading, WorkspaceState } from "../../components/ui/WorkspaceCollection";

export function ReminderContent() {
  const { businessId, error: businessError } = useWorkspaceBusiness();
  const [rules, setRules] = useState<ReminderRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (!businessId) return;

    const loadRules = async () => {
      try {
        setLoading(true);
        const data = await listReminderRules(businessId);
        setRules(data);
      } catch (err) {
        console.error("Failed to load rules:", err);
        setError(err instanceof Error ? err.message : "Failed to load reminder rules");
      } finally {
        setLoading(false);
      }
    };

    loadRules();
  }, [businessId]);

  const handleInitializeDefaults = async () => {
    if (!businessId) return;
    try {
      setLoading(true);
      const data = await initializeDefaultReminderRules(businessId);
      setRules(data);
      setInitialized(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to initialize default rules");
    } finally {
      setLoading(false);
    }
  };

  const handleRulesUpdated = async () => {
    if (!businessId) return;
    try {
      const data = await listReminderRules(businessId);
      setRules(data);
    } catch (err) {
      console.error("Failed to refresh rules:", err);
    }
  };

  if (!businessId) {
    return businessError ? (
      <WorkspaceState area="reminder" kind="error">{businessError} <Link href="/businesses" className="font-semibold underline">Manage businesses</Link></WorkspaceState>
    ) : (
      <WorkspaceState area="reminder" kind="loading">Loading your business…</WorkspaceState>
    );
  }

  return (
    <div>
      <WorkspaceHeading
        area="reminder"
        eyebrow="Workspace / Automation"
        title="Payment Reminders"
        description="Configure automatic payment reminder rules for your invoices."
      />

      {error && <p role="alert" className="workspace-notice" data-kind="error">{error}</p>}

      {loading ? (
        <WorkspaceState area="reminder" kind="loading">Loading reminder rules...</WorkspaceState>
      ) : rules.length === 0 ? (
        <WorkspaceState
          area="reminder"
          kind="empty"
          action={
            <button type="button" onClick={handleInitializeDefaults} className="workspace-button-primary">
              Initialize Default Rules
            </button>
          }
        >
          No reminder rules configured yet.
        </WorkspaceState>
      ) : (
        <ReminderRuleList businessId={businessId} rules={rules} onRulesUpdated={handleRulesUpdated} />
      )}
    </div>
  );
}
