"use client";

import { useState } from "react";
import { Receipt, deleteReceipt, downloadReceiptPdf } from "../../lib/receipts";
import { paymentMethodLabel } from "../../lib/payments";
import { formatDate, formatMoney } from "../../lib/format";

interface ReceiptListProps {
  businessId: string;
  receipts: Receipt[];
  onReceiptDeleted: () => void;
}

export function ReceiptList({ businessId, receipts, onReceiptDeleted }: ReceiptListProps) {
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [downloadLoading, setDownloadLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const handleDownload = async (receipt: Receipt) => {
    try {
      setDownloadLoading(receipt.id);
      setError(null);
      await downloadReceiptPdf(businessId, receipt.id, receipt.receiptNumber);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to download receipt");
    } finally {
      setDownloadLoading(null);
    }
  };

  const handleDelete = async (receiptId: string) => {
    try {
      setActionLoading(receiptId);
      setError(null);
      await deleteReceipt(businessId, receiptId);
      setConfirmDelete(null);
      onReceiptDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete receipt");
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <>
      {error && <p role="alert" className="workspace-notice" data-kind="error">{error}</p>}

      <h2 className="sr-only">Saved receipts</h2>
      <div className="record-list">
        {receipts.map((receipt) => (
          <article key={receipt.id} className="record-card" data-tone="mint">
            <div className="record-card-head">
              <div>
                <h3>{receipt.receiptNumber}</h3>
                <p>Invoice {receipt.invoiceNumber}</p>
              </div>
              <div className="record-card-amount">
                <p>
                  {formatMoney(receipt.amount, receipt.currency)}
                </p>
                <p>{paymentMethodLabel(receipt.paymentMethod)}</p>
              </div>
            </div>

            <div className="record-card-body record-facts">
              <div>
                <p className="record-fact-label">Payment Date</p>
                <p className="record-fact-value">{formatDate(receipt.paymentDate)}</p>
              </div>
              <div>
                <p className="record-fact-label">Receipt Date</p>
                <p className="record-fact-value">{formatDate(receipt.issueDate)}</p>
              </div>
            </div>

            <div className="record-card-actions">
              <button
                type="button"
                onClick={() => handleDownload(receipt)}
                disabled={downloadLoading === receipt.id}
                className="workspace-button-secondary"
              >
                {downloadLoading === receipt.id ? "Downloading..." : "Download PDF"}
              </button>
              <button
                type="button"
                aria-expanded={confirmDelete === receipt.id}
                onClick={() => setConfirmDelete(confirmDelete === receipt.id ? null : receipt.id)}
                className="workspace-button-danger"
              >
                Delete
              </button>
              {confirmDelete === receipt.id ? (
                <div className="record-confirm">
                  <p>Delete this receipt permanently?</p>
                  <button type="button" onClick={() => handleDelete(receipt.id)} disabled={actionLoading === receipt.id} className="workspace-button-danger" data-solid="true">
                    {actionLoading === receipt.id ? "Deleting..." : "Delete"}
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
