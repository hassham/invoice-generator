"use client";

import { useState } from "react";
import { ReminderRule, updateReminderRule } from "../../lib/reminders";
import { StatusBadge } from "../../components/ui/StatusBadge";

interface ReminderRuleListProps {
  businessId: string;
  rules: ReminderRule[];
  onRulesUpdated: () => void;
}

const TRIGGER_TYPE_LABELS: Record<string, string> = {
  BeforeDue: "Before Due Date",
  OnDue: "On Due Date",
  DaysOverdue: "Days Overdue",
};

export function ReminderRuleList({
  businessId,
  rules,
  onRulesUpdated,
}: ReminderRuleListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingData, setEditingData] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEdit = (rule: ReminderRule) => {
    setEditingId(rule.id);
    setEditingData({
      [rule.id]: {
        emailSubject: rule.emailSubject,
        emailBody: rule.emailBody,
        isActive: rule.isActive,
      },
    });
  };

  const handleSave = async (rule: ReminderRule) => {
    try {
      setLoading(true);
      setError(null);
      const data = editingData[rule.id];
      await updateReminderRule(businessId, rule.id, data);
      setEditingId(null);
      onRulesUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update rule");
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditingData({});
  };

  return (
    <>
      {error && <p role="alert" className="workspace-notice" data-kind="error">{error}</p>}

      <h2 className="sr-only">Saved reminder rules</h2>
      <div className="record-list">
        {rules.map((rule) => (
          <article key={rule.id} className="record-card" data-tone="peach">
            <div className="record-card-head">
              <div>
                <h3>
                  {TRIGGER_TYPE_LABELS[rule.triggerType] || rule.triggerType}
                  {rule.triggerType === "DaysOverdue" && ` - ${rule.triggerValue} days`}
                  {rule.triggerType === "BeforeDue" && ` - ${rule.triggerValue} days`}
                </h3>
              </div>
              <StatusBadge
                tone={rule.isActive ? "paid" : "draft"}
                label={rule.isActive ? "Active" : "Inactive"}
                className="border border-ink"
              />
            </div>

            {editingId === rule.id ? (
              <>
                <div className="record-card-body flex flex-col gap-4">
                  <div className="brand-field">
                    <label htmlFor={`subject-${rule.id}`}>Email Subject</label>
                    <input
                      id={`subject-${rule.id}`}
                      type="text"
                      value={editingData[rule.id]?.emailSubject || ""}
                      onChange={(e) =>
                        setEditingData({
                          ...editingData,
                          [rule.id]: { ...editingData[rule.id], emailSubject: e.target.value },
                        })
                      }
                    />
                  </div>

                  <div className="brand-field">
                    <label htmlFor={`body-${rule.id}`}>Email Body</label>
                    <textarea
                      id={`body-${rule.id}`}
                      value={editingData[rule.id]?.emailBody || ""}
                      onChange={(e) =>
                        setEditingData({
                          ...editingData,
                          [rule.id]: { ...editingData[rule.id], emailBody: e.target.value },
                        })
                      }
                      rows={4}
                    />
                  </div>

                  <label htmlFor={`active-${rule.id}`} className="brand-check">
                    <input
                      type="checkbox"
                      id={`active-${rule.id}`}
                      checked={editingData[rule.id]?.isActive || false}
                      onChange={(e) =>
                        setEditingData({
                          ...editingData,
                          [rule.id]: { ...editingData[rule.id], isActive: e.target.checked },
                        })
                      }
                    />
                    Active
                  </label>
                </div>

                <div className="record-card-actions">
                  <button type="button" onClick={() => handleSave(rule)} disabled={loading} className="workspace-button-primary">
                    {loading ? "Saving..." : "Save"}
                  </button>
                  <button type="button" onClick={handleCancel} className="workspace-button-secondary">
                    Cancel
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="record-card-body flex flex-col gap-3">
                  <div>
                    <p className="record-fact-label">Subject</p>
                    <p className="record-fact-value">{rule.emailSubject}</p>
                  </div>
                  <div>
                    <p className="record-fact-label">Body</p>
                    <p className="mt-1 whitespace-pre-wrap">{rule.emailBody}</p>
                  </div>
                </div>

                <div className="record-card-actions">
                  <button type="button" onClick={() => handleEdit(rule)} className="workspace-button-secondary">
                    Edit
                  </button>
                </div>
              </>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
