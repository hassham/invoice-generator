import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listByBusiness, type CreditNote } from "../../lib/creditNotes";
import { listInvoices } from "../../lib/invoiceList";
import { CreditNoteContent } from "./CreditNoteContent";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("businessId=biz-1") }));
vi.mock("../../lib/invoiceList", () => ({ listInvoices: vi.fn() }));
vi.mock("../../lib/creditNotes", () => ({ listByBusiness: vi.fn(), deleteCreditNote: vi.fn(), downloadCreditNotePdf: vi.fn() }));

const note = {
  id: "note-1",
  creditNoteNumber: "CN-0001",
  reason: "Goodwill",
  amount: 10,
  currency: "AUD",
  issueDate: "2030-01-01",
} as CreditNote;

describe("CreditNoteContent", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(listInvoices).mockResolvedValue({ items: [], page: 1, pageSize: 100, totalCount: 0 });
  });

  it("reports a failed load instead of saying there are no credit notes, and can try again", async () => {
    vi.mocked(listByBusiness).mockRejectedValueOnce(new Error("Failed to load credit notes.")).mockResolvedValue([note]);
    const user = userEvent.setup();
    render(<CreditNoteContent />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Failed to load credit notes.");
    expect(screen.queryByText("No credit notes yet.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Credit Notes" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("CN-0001")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Credit Notes (1)" })).toBeInTheDocument();
  });
});
