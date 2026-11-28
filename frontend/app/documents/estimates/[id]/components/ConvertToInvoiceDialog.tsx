"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { convertEstimateToInvoice } from "../../../../lib/estimate";
import { Dialog } from "../../../../components/ui/Dialog";

interface ConvertToInvoiceDialogProps {
  estimateId: string;
  estimateNumber: string;
  onClose: () => void;
}

export function ConvertToInvoiceDialog({ estimateId, estimateNumber, onClose }: ConvertToInvoiceDialogProps) {
  const router = useRouter();
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setConverting(true);
    setError(null);
    try {
      const invoiceId = await convertEstimateToInvoice(estimateId);
      onClose();
      router.push(`/documents/invoices/${invoiceId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to convert this estimate.");
      setConverting(false);
    }
  };

  return (
    <Dialog
      open
      title="Convert Estimate to Invoice?"
      onClose={() => {
        if (!converting) onClose();
      }}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={converting} className="workspace-button-secondary">
            Cancel
          </button>
          <button type="button" onClick={() => void handleConfirm()} disabled={converting} className="workspace-button-primary">
            {converting ? "Converting…" : "Convert"}
          </button>
        </>
      }
    >
      <p className="text-sm text-muted">
        This will create a new invoice from estimate <strong>{estimateNumber}</strong>. The estimate will be marked as converted.
      </p>
      {error ? <p role="alert" className="workspace-notice" data-kind="error">{error}</p> : null}
    </Dialog>
  );
}
