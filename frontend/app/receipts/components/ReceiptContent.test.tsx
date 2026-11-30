import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listInvoices } from "../../lib/invoiceList";
import { listByBusiness, type Receipt } from "../../lib/receipts";
import { ReceiptContent } from "./ReceiptContent";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("businessId=biz-1") }));
vi.mock("../../lib/invoiceList", () => ({ listInvoices: vi.fn() }));
vi.mock("../../lib/receipts", () => ({ listByBusiness: vi.fn(), deleteReceipt: vi.fn(), downloadReceiptPdf: vi.fn() }));

const receipt = {
  id: "receipt-1",
  receiptNumber: "RCP-0001",
  invoiceNumber: "INV-0001",
  amount: 50,
  currency: "AUD",
  paymentMethod: "BankTransfer",
  paymentDate: "2030-01-01",
  issueDate: "2030-01-02",
} as Receipt;

describe("ReceiptContent", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(listInvoices).mockResolvedValue({ items: [], page: 1, pageSize: 100, totalCount: 0 });
  });

  it("reports a failed load instead of saying there are no receipts, and can try again", async () => {
    vi.mocked(listByBusiness).mockRejectedValueOnce(new Error("Failed to load receipts.")).mockResolvedValue([receipt]);
    const user = userEvent.setup();
    render(<ReceiptContent />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Failed to load receipts.");
    expect(screen.queryByText("No receipts yet.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Receipts" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("RCP-0001")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Receipts (1)" })).toBeInTheDocument();
  });

  it("names the payment method in words", async () => {
    vi.mocked(listByBusiness).mockResolvedValue([receipt]);
    render(<ReceiptContent />);

    expect(await screen.findByText("Bank transfer")).toBeInTheDocument();
  });
});
