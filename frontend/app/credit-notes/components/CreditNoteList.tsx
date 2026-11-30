"use client";

import { useState } from "react";
import { CreditNote, deleteCreditNote, downloadCreditNotePdf } from "../../lib/creditNotes";
import { WorkspaceState } from "../../components/ui/WorkspaceCollection";

interface CreditNoteListProps {
  businessId: string;
  creditNotes: CreditNote[];
  onCreditNoteDeleted: () => void;
}

export function CreditNoteList({
  businessId,
  creditNotes,
  onCreditNoteDeleted,
}: CreditNoteListProps) {
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);

  // IG-308: the credit note renders through the shared document engine, labelled "Credit Note".
  const handleDownload = async (note: CreditNote) => {
    try {
      setDownloading(note.id);
      setError(null);
      await downloadCreditNotePdf(businessId, note.id, note.creditNoteNumber);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to download this credit note.");
    } finally {
      setDownloading(null);
    }
  };

  const handleDelete = async (creditNoteId: string) => {
    try {
      setActionLoading(creditNoteId);
      setError(null);
      await deleteCreditNote(businessId, creditNoteId);
      setConfirmDelete(null);
      onCreditNoteDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete credit note");
    } finally {
      setActionLoading(null);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  if (creditNotes.length === 0) {
    return <WorkspaceState area="credit" kind="empty">No credit notes yet</WorkspaceState>;
  }

  return (
    <>
      {error && <p role="alert" className="workspace-notice" data-kind="error">{error}</p>}

      <h2 className="sr-only">Saved credit notes</h2>
      <div className="record-list">
        {creditNotes.map((note) => (
          <article key={note.id} className="record-card" data-tone="pink">
            <div className="record-card-head">
              <div>
                <h3>{note.creditNoteNumber}</h3>
                <p>{note.reason}</p>
              </div>
              <div className="record-card-amount">
                <p>
                  {note.amount.toFixed(2)} {note.currency}
                </p>
                <p>{formatDate(note.issueDate)}</p>
              </div>
            </div>

            {note.notes && (
              <div className="record-card-body">
                <p className="record-fact-label">Notes</p>
                <p className="record-fact-value">{note.notes}</p>
              </div>
            )}

            <div className="record-card-actions">
              <button
                type="button"
                onClick={() => handleDownload(note)}
                disabled={downloading === note.id}
                className="workspace-button-secondary"
              >
                {downloading === note.id ? "Preparing…" : "Download PDF"}
              </button>
              <button
                type="button"
                aria-expanded={confirmDelete === note.id}
                onClick={() => setConfirmDelete(confirmDelete === note.id ? null : note.id)}
                className="workspace-button-danger"
              >
                Delete
              </button>
              {confirmDelete === note.id ? (
                <div className="record-confirm">
                  <p>Delete this credit note permanently?</p>
                  <button type="button" onClick={() => handleDelete(note.id)} disabled={actionLoading === note.id} className="workspace-button-danger" data-solid="true">
                    {actionLoading === note.id ? "Deleting..." : "Delete"}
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
