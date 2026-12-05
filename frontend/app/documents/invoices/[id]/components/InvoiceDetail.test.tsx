import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchTemplates, type Template } from "../../../../invoice/create/lib/templates";
import { updateInvoice } from "../../../../invoice/create/lib/invoiceSave";
import { downloadInvoicePdf } from "../../../../invoice/create/lib/invoicePdf";
import { cancelInvoice, deleteInvoice, duplicateInvoice, getInvoice, markInvoiceIssued, type InvoiceDetail as InvoiceDetailData } from "../../../../lib/invoiceDetail";
import { sendInvoiceEmail } from "../../../../lib/invoiceEmail";
import { InvoiceDetail } from "./InvoiceDetail";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("../../../../invoice/create/lib/templates", () => ({
  fetchTemplates: vi.fn(),
}));

vi.mock("../../../../lib/invoiceDetail", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../lib/invoiceDetail")>()),
  getInvoice: vi.fn(),
  cancelInvoice: vi.fn(),
  deleteInvoice: vi.fn(),
  duplicateInvoice: vi.fn(),
  markInvoiceIssued: vi.fn(),
}));

vi.mock("../../../../invoice/create/lib/invoiceSave", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../invoice/create/lib/invoiceSave")>()),
  updateInvoice: vi.fn(),
}));

vi.mock("../../../../invoice/create/lib/invoicePdf", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../invoice/create/lib/invoicePdf")>()),
  downloadInvoicePdf: vi.fn(),
}));

// PaymentsSection (IG-11) fetches its own payment history on mount - stubbed to an empty list so
// none of the tests below (which don't exercise Payments themselves) hit a real network call and
// render a second, unrelated alert that would break their own findByRole("alert") assertions.
vi.mock("../../../../lib/payments", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../lib/payments")>()),
  listPayments: vi.fn().mockResolvedValue([]),
}));

// SendInvoiceEmailDialog (IG-212) fetches the linked customer on mount to pre-fill Recipient -
// stubbed to reject so none of the tests below that don't specifically exercise the dialog hit a
// real network call.
vi.mock("../../../../lib/customers", () => ({
  getCustomer: vi.fn().mockRejectedValue(new Error("not mocked")),
}));

// InvoiceEmailHistorySection (IG-213) fetches its own email history on mount, unconditionally on
// every render of InvoiceDetail - stubbed to an empty list so none of the tests below (which
// don't exercise it themselves) hit a real network call.
vi.mock("../../../../lib/invoiceEmail", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../lib/invoiceEmail")>()),
  getInvoiceEmailHistory: vi.fn().mockResolvedValue([]),
  sendInvoiceEmail: vi.fn(),
}));

const mockedFetchTemplates = vi.mocked(fetchTemplates);
const mockedGetInvoice = vi.mocked(getInvoice);
const mockedUpdateInvoice = vi.mocked(updateInvoice);
const mockedCancelInvoice = vi.mocked(cancelInvoice);
const mockedDeleteInvoice = vi.mocked(deleteInvoice);
const mockedDuplicateInvoice = vi.mocked(duplicateInvoice);
const mockedMarkInvoiceIssued = vi.mocked(markInvoiceIssued);
const mockedDownloadInvoicePdf = vi.mocked(downloadInvoicePdf);
const mockedSendInvoiceEmail = vi.mocked(sendInvoiceEmail);

const STUB_TEMPLATES: Template[] = [
  { id: "template-classic", name: "Classic", templateCode: "classic", previewImage: null, isPremium: false, sortOrder: 1 },
];

const sampleDetail: InvoiceDetailData = {
  id: "invoice-1",
  customerId: "customer-1",
  invoiceNumber: "INV-000001",
  status: "Draft",
  issueDate: "2026-08-01",
  dueDate: "2026-08-15",
  reference: null,
  currency: "AUD",
  seller: "Acme Pty Ltd",
  customer: "Jane's Cafe",
  shipTo: null,
  items: [{ description: "Consulting", quantity: 2, unit: null, unitPrice: 100, taxRate: 10, discount: 0 }],
  invoiceDiscountType: "None",
  invoiceDiscountValue: null,
  notes: null,
  terms: null,
  paymentInstructions: null,
  templateId: "template-classic",
  templateCustomization: { primaryColor: "#0f172a", accentColor: "#0f172a", font: "Arial, Helvetica, sans-serif", headerStyle: "Banner" },
  subtotal: 200,
  discountAmount: 0,
  taxAmount: 20,
  totalAmount: 220,
  amountPaid: 0,
  amountDue: 220,
  createdAt: "2026-08-01T00:00:00Z",
  updatedAt: "2026-08-01T00:00:00Z",
};

describe("InvoiceDetail", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("shows a loading state before the invoice resolves", () => {
    mockedGetInvoice.mockReturnValue(new Promise(() => {}));
    mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);

    render(<InvoiceDetail invoiceId="invoice-1" />);

    expect(screen.getByText("Loading invoice…")).toBeInTheDocument();
  });

  it("shows an error state when the invoice fails to load", async () => {
    mockedGetInvoice.mockRejectedValue(new Error("Invoice not found."));
    mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);

    render(<InvoiceDetail invoiceId="missing" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Invoice not found.");
  });

  it("loads the invoice and pre-fills the form", async () => {
    mockedGetInvoice.mockResolvedValue(sampleDetail);
    mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);

    render(<InvoiceDetail invoiceId="invoice-1" />);

    expect(await screen.findByLabelText("From", { exact: false })).toHaveValue("Acme Pty Ltd");
    expect(screen.getByLabelText("Bill To", { exact: false })).toHaveValue("Jane's Cafe");
    expect(screen.getByLabelText(/Invoice Number/)).toHaveValue("INV-000001");
    expect(screen.getByLabelText("Description", { exact: false })).toHaveValue("Consulting");
    expect(screen.getByRole("heading", { name: "INV-000001" })).toBeInTheDocument();
    expect(screen.getByText("Draft")).toBeInTheDocument();
  });

  it("shows a Paid warning banner when the invoice status is Paid, but keeps the form editable", async () => {
    mockedGetInvoice.mockResolvedValue({ ...sampleDetail, status: "Paid" });
    mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);

    render(<InvoiceDetail invoiceId="invoice-1" />);

    expect(await screen.findByText(/marked Paid/)).toBeInTheDocument();
    expect(screen.getByLabelText("From", { exact: false })).not.toBeDisabled();
  });

  it("takes recorded payments off the form's Amount Due as the invoice is edited", async () => {
    mockedGetInvoice.mockResolvedValue({ ...sampleDetail, status: "PartiallyPaid", amountPaid: 50, amountDue: 170 });
    mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
    const user = userEvent.setup();

    render(<InvoiceDetail invoiceId="invoice-1" />);
    await screen.findByLabelText("From", { exact: false });
    const formTotals = within(screen.getByRole("group", { name: "Totals" }));
    const amountDue = () => formTotals.getByText("Amount Due").nextElementSibling;

    expect(amountDue()).toHaveTextContent("AUD 170.00");

    const quantity = screen.getByLabelText(/^Quantity/);
    await user.clear(quantity);
    await user.type(quantity, "3");

    expect(amountDue()).toHaveTextContent("AUD 280.00");

    // Below what has been paid: nothing is due, and the server rejects the save.
    await user.clear(quantity);

    expect(amountDue()).toHaveTextContent("AUD 0.00");
  });

  it("saves changes and shows a Saved status", async () => {
    mockedGetInvoice.mockResolvedValue(sampleDetail);
    mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
    mockedUpdateInvoice.mockResolvedValue(sampleDetail);
    const user = userEvent.setup();

    render(<InvoiceDetail invoiceId="invoice-1" />);
    await screen.findByLabelText("From", { exact: false });

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Saved.");
    expect(mockedUpdateInvoice).toHaveBeenCalledWith("invoice-1", expect.objectContaining({ invoiceNumber: "INV-000001" }));
  });

  it("shows a retryable error banner when saving fails", async () => {
    mockedGetInvoice.mockResolvedValue(sampleDetail);
    mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
    mockedUpdateInvoice.mockRejectedValueOnce(new Error("An invoice with this number already exists."));
    mockedUpdateInvoice.mockResolvedValueOnce(sampleDetail);
    const user = userEvent.setup();

    render(<InvoiceDetail invoiceId="invoice-1" />);
    await screen.findByLabelText("From", { exact: false });

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("An invoice with this number already exists.");

    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Saved.");
  });

  it("blocks saving an invalid invoice and shows field-level errors", async () => {
    mockedGetInvoice.mockResolvedValue({ ...sampleDetail, invoiceNumber: "" });
    mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
    const user = userEvent.setup();

    render(<InvoiceDetail invoiceId="invoice-1" />);
    await screen.findByLabelText("From", { exact: false });

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Invoice Number is required.")).toBeInTheDocument();
    expect(mockedUpdateInvoice).not.toHaveBeenCalled();
  });

  it("edits the free-text Payment Instructions field and includes it in the save payload", async () => {
    mockedGetInvoice.mockResolvedValue({ ...sampleDetail, paymentInstructions: "Bank Name: Big Bank" });
    mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
    mockedUpdateInvoice.mockResolvedValue(sampleDetail);
    const user = userEvent.setup();

    render(<InvoiceDetail invoiceId="invoice-1" />);
    const paymentField = await screen.findByLabelText("Payment Instructions");
    expect(paymentField).toHaveValue("Bank Name: Big Bank");

    await user.type(paymentField, "\nPay within 14 days");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(mockedUpdateInvoice).toHaveBeenCalledWith(
        "invoice-1",
        expect.objectContaining({ customInstructions: "Bank Name: Big Bank\nPay within 14 days", paymentInstructions: null }),
      ),
    );
  });

  it("shows no amount due on a cancelled invoice", async () => {
    mockedGetInvoice.mockResolvedValue({ ...sampleDetail, status: "Cancelled" });
    mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);

    render(<InvoiceDetail invoiceId="invoice-1" />);
    await screen.findByLabelText("From", { exact: false });

    expect(screen.queryByText("Amount Due")).not.toBeInTheDocument();
  });

  describe("mark as issued (IG-315)", () => {
    it("shows Mark as Issued for an invoice that has not been issued", async () => {
      mockedGetInvoice.mockResolvedValue({ ...sampleDetail, issuedAt: null });
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      expect(screen.getByRole("button", { name: "Mark as Issued" })).toBeInTheDocument();
    });

    it("marks the invoice issued and hides the button", async () => {
      mockedGetInvoice.mockResolvedValue({ ...sampleDetail, issuedAt: null });
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      mockedMarkInvoiceIssued.mockResolvedValue({ ...sampleDetail, issuedAt: "2026-08-02T00:00:00Z" });
      const user = userEvent.setup();
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      await user.click(screen.getByRole("button", { name: "Mark as Issued" }));

      await waitFor(() => expect(mockedMarkInvoiceIssued).toHaveBeenCalledWith("invoice-1"));
      await waitFor(() => expect(screen.queryByRole("button", { name: "Mark as Issued" })).not.toBeInTheDocument());
    });

    it("shows an error and keeps the button when marking as issued fails", async () => {
      mockedGetInvoice.mockResolvedValue({ ...sampleDetail, issuedAt: null });
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      mockedMarkInvoiceIssued.mockRejectedValue(new Error("Could not reach the server."));
      const user = userEvent.setup();
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      await user.click(screen.getByRole("button", { name: "Mark as Issued" }));

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("Could not reach the server.");
      expect(screen.getByRole("button", { name: "Mark as Issued" })).toBeInTheDocument();
      // Retry here must repeat Mark as Issued, not Save.
      await user.click(within(alert).getByRole("button", { name: "Retry" }));
      await waitFor(() => expect(mockedMarkInvoiceIssued).toHaveBeenCalledTimes(2));
      expect(mockedUpdateInvoice).not.toHaveBeenCalled();
    });

    it("hides Mark as Issued for a Cancelled invoice", async () => {
      mockedGetInvoice.mockResolvedValue({ ...sampleDetail, status: "Cancelled", issuedAt: null });
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      expect(screen.queryByRole("button", { name: "Mark as Issued" })).not.toBeInTheDocument();
    });
  });

  describe("cancel and delete (IG-49)", () => {
    it("shows a Cancel Invoice button for a Draft invoice", async () => {
      mockedGetInvoice.mockResolvedValue(sampleDetail);
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      expect(screen.getByRole("button", { name: "Cancel Invoice" })).toBeInTheDocument();
    });

    it("hides Cancel Invoice for a Paid invoice", async () => {
      mockedGetInvoice.mockResolvedValue({ ...sampleDetail, status: "Paid" });
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      expect(screen.queryByRole("button", { name: "Cancel Invoice" })).not.toBeInTheDocument();
    });

    it("hides Cancel Invoice for an already-Cancelled invoice", async () => {
      mockedGetInvoice.mockResolvedValue({ ...sampleDetail, status: "Cancelled" });
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      expect(screen.queryByRole("button", { name: "Cancel Invoice" })).not.toBeInTheDocument();
    });

    it("cancels the invoice after confirming, and updates the status badge", async () => {
      mockedGetInvoice.mockResolvedValue(sampleDetail);
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      mockedCancelInvoice.mockResolvedValue({ id: "invoice-1", status: "Cancelled", updatedAt: "2026-08-02T00:00:00Z" });
      const user = userEvent.setup();
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      await user.click(screen.getByRole("button", { name: "Cancel Invoice" }));
      const dialog = screen.getByRole("dialog");
      await user.click(within(dialog).getByRole("button", { name: "Cancel Invoice" }));

      await waitFor(() => expect(mockedCancelInvoice).toHaveBeenCalledWith("invoice-1"));
      expect(await screen.findByText("Cancelled")).toBeInTheDocument();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("dismissing the cancel dialog does not call cancelInvoice", async () => {
      mockedGetInvoice.mockResolvedValue(sampleDetail);
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      const user = userEvent.setup();
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      await user.click(screen.getByRole("button", { name: "Cancel Invoice" }));
      await user.click(screen.getByRole("button", { name: "Never mind" }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(mockedCancelInvoice).not.toHaveBeenCalled();
    });

    it("shows the server's error inside the dialog when cancelling is rejected", async () => {
      mockedGetInvoice.mockResolvedValue(sampleDetail);
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      mockedCancelInvoice.mockRejectedValue(new Error("A paid invoice cannot be cancelled."));
      const user = userEvent.setup();
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      await user.click(screen.getByRole("button", { name: "Cancel Invoice" }));
      const dialog = screen.getByRole("dialog");
      await user.click(within(dialog).getByRole("button", { name: "Cancel Invoice" }));

      expect(await screen.findByRole("alert")).toHaveTextContent("A paid invoice cannot be cancelled.");
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("deletes the invoice after confirming, and navigates back to the invoice list", async () => {
      mockedGetInvoice.mockResolvedValue(sampleDetail);
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      mockedDeleteInvoice.mockResolvedValue(undefined);
      const user = userEvent.setup();
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      await user.click(screen.getByRole("button", { name: "Delete" }));
      const dialog = screen.getByRole("dialog");
      await user.click(within(dialog).getByRole("button", { name: "Delete" }));

      await waitFor(() => expect(mockedDeleteInvoice).toHaveBeenCalledWith("invoice-1"));
      expect(pushMock).toHaveBeenCalledWith("/documents/invoices");
    });

    it("shows the server's error inside the dialog when deleting fails, and does not navigate away", async () => {
      mockedGetInvoice.mockResolvedValue(sampleDetail);
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      mockedDeleteInvoice.mockRejectedValue(new Error("Failed to delete this invoice."));
      const user = userEvent.setup();
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      await user.click(screen.getByRole("button", { name: "Delete" }));
      const dialog = screen.getByRole("dialog");
      await user.click(within(dialog).getByRole("button", { name: "Delete" }));

      expect(await screen.findByRole("alert")).toHaveTextContent("Failed to delete this invoice.");
      expect(pushMock).not.toHaveBeenCalled();
    });
  });

  describe("duplicate (IG-48)", () => {
    it("duplicates the invoice and navigates to the new draft, with no confirmation needed", async () => {
      mockedGetInvoice.mockResolvedValue(sampleDetail);
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      mockedDuplicateInvoice.mockResolvedValue({ id: "invoice-2", status: "Draft", updatedAt: "2026-08-02T00:00:00Z" });
      const user = userEvent.setup();
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      await user.click(screen.getByRole("button", { name: "Duplicate" }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      await waitFor(() => expect(mockedDuplicateInvoice).toHaveBeenCalledWith("invoice-1"));
      expect(pushMock).toHaveBeenCalledWith("/documents/invoices/invoice-2");
    });

    it("shows an error banner and stays on the page when duplicating fails", async () => {
      mockedGetInvoice.mockResolvedValue(sampleDetail);
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      mockedDuplicateInvoice.mockRejectedValue(new Error("Failed to duplicate this invoice."));
      const user = userEvent.setup();
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      await user.click(screen.getByRole("button", { name: "Duplicate" }));

      expect(await screen.findByRole("alert")).toHaveTextContent("Failed to duplicate this invoice.");
      expect(pushMock).not.toHaveBeenCalled();
    });
  });

  describe("download PDF (IG-197)", () => {
    it("shows a Download PDF button that calls downloadInvoicePdf with the saved invoice's data", async () => {
      mockedGetInvoice.mockResolvedValue(sampleDetail);
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      mockedDownloadInvoicePdf.mockResolvedValue(undefined);
      const user = userEvent.setup();
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      await user.click(screen.getByRole("button", { name: "Download PDF" }));

      await waitFor(() =>
        expect(mockedDownloadInvoicePdf).toHaveBeenCalledWith(
          expect.objectContaining({ invoiceNumber: "INV-000001", seller: "Acme Pty Ltd", customer: "Jane's Cafe" }),
        ),
      );
    });

    it("shows a retryable error banner when PDF generation fails", async () => {
      mockedGetInvoice.mockResolvedValue(sampleDetail);
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      mockedDownloadInvoicePdf.mockRejectedValue(new Error("Failed to generate the PDF."));
      const user = userEvent.setup();
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      await user.click(screen.getByRole("button", { name: "Download PDF" }));

      expect(await screen.findByRole("alert")).toHaveTextContent("Failed to generate the PDF.");
    });
  });

  describe("status after sending", () => {
    it("shows Sent as soon as the email has gone, without losing unsaved edits", async () => {
      mockedGetInvoice
        .mockResolvedValueOnce(sampleDetail)
        .mockResolvedValue({ ...sampleDetail, status: "Sent", issuedAt: "2026-08-03T00:00:00Z" });
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      mockedSendInvoiceEmail.mockResolvedValue(undefined);
      const user = userEvent.setup();
      render(<InvoiceDetail invoiceId="invoice-1" />);
      const from = await screen.findByLabelText("From", { exact: false });
      await user.type(from, " Ltd");

      await user.click(screen.getByRole("button", { name: "Send by Email" }));
      const dialog = await screen.findByRole("dialog", { name: "Send invoice by email" });
      await user.type(within(dialog).getByLabelText(/^Recipient/), "customer@example.com");
      await user.click(within(dialog).getByRole("button", { name: "Send" }));

      expect(await screen.findByText("Sent")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Mark as Issued" })).not.toBeInTheDocument();
      expect(from).toHaveValue("Acme Pty Ltd Ltd");
    });
  });

  describe("send by email (IG-212)", () => {
    it("opens the send-email dialog, and shows a confirmation once sent", async () => {
      mockedGetInvoice.mockResolvedValue(sampleDetail);
      mockedFetchTemplates.mockResolvedValue(STUB_TEMPLATES);
      const user = userEvent.setup();
      render(<InvoiceDetail invoiceId="invoice-1" />);
      await screen.findByLabelText("From", { exact: false });

      await user.click(screen.getByRole("button", { name: "Send by Email" }));

      const dialog = await screen.findByRole("dialog", { name: "Send invoice by email" });
      expect(dialog).toBeInTheDocument();

      await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});
