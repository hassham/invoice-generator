import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { generateNextEstimateNumber, getBusinessProfile } from "../../../lib/business";
import { listCustomers } from "../../../lib/customers";
import { createEstimate } from "../../../lib/estimate";
import { fetchTemplates } from "../../../invoice/create/lib/templates";
import { CreateEstimateEditor } from "./CreateEstimateEditor";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("../../../lib/business", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../lib/business")>()),
  getBusinessProfile: vi.fn(),
  generateNextEstimateNumber: vi.fn(),
}));
vi.mock("../../../lib/customers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../lib/customers")>()),
  listCustomers: vi.fn(),
}));
vi.mock("../../../lib/estimate", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../lib/estimate")>()),
  createEstimate: vi.fn(),
}));
vi.mock("../../../invoice/create/lib/templates", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../invoice/create/lib/templates")>()),
  fetchTemplates: vi.fn(),
}));

describe("CreateEstimateEditor", () => {
  beforeEach(() => {
    vi.mocked(getBusinessProfile).mockResolvedValue({ businessName: "Harbour Studio", defaultCurrency: "AUD" } as never);
    vi.mocked(generateNextEstimateNumber).mockResolvedValue({ estimateNumber: "EST-0001" } as never);
    vi.mocked(listCustomers).mockResolvedValue([]);
    vi.mocked(fetchTemplates).mockResolvedValue([]);
    vi.mocked(createEstimate).mockReset();
  });

  it("starts in the Basic view beside a live preview worded as an estimate", async () => {
    const user = userEvent.setup();
    render(<CreateEstimateEditor />);

    expect(await screen.findByRole("button", { name: "Basic" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText(/^Ship To/)).not.toBeVisible();
    expect(screen.getByText("Live estimate preview")).toBeInTheDocument();
    expect(screen.getByText("Expiry date")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Bill To/), "Northwind Coffee");

    expect(screen.getByText("Northwind Coffee", { selector: "p" })).toBeInTheDocument();
  });

  it("reveals Advanced when a save fails on a field the Basic view hides", async () => {
    const user = userEvent.setup();
    render(<CreateEstimateEditor />);

    await user.click(await screen.findByRole("button", { name: "Advanced" }));
    await user.clear(screen.getByLabelText(/^Expiry Date/));
    await user.click(screen.getByRole("button", { name: "Basic" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("button", { name: "Advanced" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText(/^Expiry Date/)).toBeVisible();
    expect(createEstimate).not.toHaveBeenCalled();
  });

  it("never shows an Amount Due line, in Basic or Advanced", async () => {
    const user = userEvent.setup();
    render(<CreateEstimateEditor />);

    await user.click(await screen.findByRole("button", { name: "Advanced" }));
    expect(screen.queryByText("Amount Due")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Basic" }));
    expect(screen.queryByText("Amount Due")).not.toBeInTheDocument();
  });
});
