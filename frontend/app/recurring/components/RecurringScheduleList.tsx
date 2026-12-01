"use client";

import { useState } from "react";
import {
  RecurringSchedule,
  pauseRecurringSchedule,
  resumeRecurringSchedule,
  cancelRecurringSchedule,
} from "../../lib/recurring";
import { StatusBadge } from "../../components/ui/StatusBadge";
import type { Customer } from "../../lib/customers";
import { customerDisplayName } from "../../invoice/create/lib/customerPicker";
import { formatDate } from "../../lib/format";

interface RecurringScheduleListProps {
  businessId: string;
  schedules: RecurringSchedule[];
  /** Null while loading, or if the list could not be loaded. */
  customers: Customer[] | null;
  customersLoading: boolean;
  onScheduleUpdated: () => void;
}

export function RecurringScheduleList({
  businessId,
  schedules,
  customers,
  customersLoading,
  onScheduleUpdated,
}: RecurringScheduleListProps) {
  const customerName = (customerId: string) => {
    const customer = customers?.find((candidate) => candidate.id === customerId);
    if (customer) return customerDisplayName(customer);
    return customersLoading ? "Loading…" : "Name unavailable";
  };

  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const handlePause = async (scheduleId: string) => {
    try {
      setActionLoading(scheduleId);
      setError(null);
      await pauseRecurringSchedule(businessId, scheduleId);
      onScheduleUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to pause schedule");
    } finally {
      setActionLoading(null);
    }
  };

  const handleResume = async (scheduleId: string) => {
    try {
      setActionLoading(scheduleId);
      setError(null);
      await resumeRecurringSchedule(businessId, scheduleId);
      onScheduleUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resume schedule");
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancel = async (scheduleId: string) => {
    try {
      setActionLoading(scheduleId);
      setError(null);
      await cancelRecurringSchedule(businessId, scheduleId);
      setConfirmDelete(null);
      onScheduleUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel schedule");
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <>
      {error && <p role="alert" className="workspace-notice" data-kind="error">{error}</p>}

      <h2 className="sr-only">Saved schedules</h2>
      <div className="record-list">
        {schedules.map((schedule) => (
          <article key={schedule.id} className="record-card" data-tone="mint">
            <div className="record-card-head">
              <div>
                <h3>Schedule #{schedule.id.slice(0, 8)}</h3>
                <p>
                  Customer: {customerName(schedule.customerId)} · Frequency: {schedule.frequency}
                </p>
              </div>
              <StatusBadge
                tone={schedule.isActive ? "paid" : "draft"}
                label={schedule.isActive ? "Active" : "Paused"}
                className="border border-ink"
              />
            </div>

            <div className="record-card-body record-facts">
              <div>
                <p className="record-fact-label">Start Date</p>
                <p className="record-fact-value">{formatDate(schedule.startDate)}</p>
              </div>
              <div>
                <p className="record-fact-label">End Date</p>
                <p className="record-fact-value">{schedule.endDate ? formatDate(schedule.endDate) : "None"}</p>
              </div>
              <div>
                <p className="record-fact-label">Next Run</p>
                <p className="record-fact-value">{formatDate(schedule.nextRunDate)}</p>
              </div>
              <div>
                <p className="record-fact-label">Auto Send</p>
                <p className="record-fact-value">{schedule.autoSend ? "Enabled" : "Disabled"}</p>
              </div>
            </div>

            <div className="record-card-actions">
              {schedule.isActive ? (
                <button
                  type="button"
                  onClick={() => handlePause(schedule.id)}
                  disabled={actionLoading === schedule.id}
                  className="workspace-button-secondary"
                >
                  {actionLoading === schedule.id ? "Pausing..." : "Pause"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleResume(schedule.id)}
                  disabled={actionLoading === schedule.id}
                  className="workspace-button-primary"
                >
                  {actionLoading === schedule.id ? "Resuming..." : "Resume"}
                </button>
              )}
              <button
                type="button"
                aria-expanded={confirmDelete === schedule.id}
                onClick={() => setConfirmDelete(confirmDelete === schedule.id ? null : schedule.id)}
                className="workspace-button-danger"
              >
                Cancel
              </button>
              {confirmDelete === schedule.id ? (
                <div className="record-confirm">
                  <p>Cancel this schedule permanently?</p>
                  <button type="button" onClick={() => handleCancel(schedule.id)} disabled={actionLoading === schedule.id} className="workspace-button-danger" data-solid="true">
                    {actionLoading === schedule.id ? "Cancelling..." : "Cancel"}
                  </button>
                  <button type="button" onClick={() => setConfirmDelete(null)} className="workspace-button-secondary">
                    Keep
                  </button>
                </div>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
