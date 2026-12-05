import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchTemplates } from "../../../../invoice/create/lib/templates";
import { getEstimate, type EstimateDetail as EstimateDetailData } from "../../../../lib/estimate";
import { EstimateDetail } from "./EstimateDetail";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("../../../../invoice/create/lib/templates", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../invoice/create/lib/templates")>()),
  fetchTemplates: vi.fn(),
}));
vi.mock("../../../../lib/estimate", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../lib/estimate")>()),
  getEstimate: vi.fn(),
}));
// The email history section fetches on mount; stub it so no real network call is made.
vi.mock("./EstimateEmailHistorySection", () => ({ EstimateEmailHistorySection: () => null }));

const sampleEstimate: EstimateDetailData = {
  id: "estimate-1",
  customerId: "customer-1",
  estimateNumber: "EST-0001",
  status: "Draft",
  issueDate: "2026-08-01",
  expiryDate: "2026-08-31",
  reference: null,
  currency: "AUD",
  seller: "Acme Pty Ltd",
  customer: "Jane's Cafe",
  shipTo: null,
  items: [{ description: "Consulting", quantity: 2, unit: null, unitPrice: 100, taxRate: 10, discount: 0 }],
  discountType: "None",
  discountValue: null,
  notes: null,
  terms: null,
  paymentInstructions: null,
  templateId: null,
  templateCustomization: null,
  subtotal: 200,
  discountAmount: 0,
  taxAmount: 20,
  totalAmount: 220,
  createdAt: "2026-08-01T00:00:00Z",
  updatedAt: "2026-08-01T00:00:00Z",
};

describe("EstimateDetail", () => {
  beforeEach(() => {
    vi.mocked(fetchTemplates).mockResolvedValue([]);
    vi.mocked(getEstimate).mockResolvedValue(sampleEstimate);
  });

  it("shows the estimate's Total but no Amount Due line", async () => {
    render(<EstimateDetail estimateId="estimate-1" />);

    await screen.findByLabelText("From", { exact: false });

    expect(screen.getAllByText("Total").length).toBeGreaterThan(0);
    expect(screen.queryByText("Amount Due")).not.toBeInTheDocument();
  });
});
