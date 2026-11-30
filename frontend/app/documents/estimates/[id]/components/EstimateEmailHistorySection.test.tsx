import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getEstimateEmailHistory } from "../../../../lib/estimateEmail";
import { EstimateEmailHistorySection } from "./EstimateEmailHistorySection";

vi.mock("../../../../lib/estimateEmail", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../lib/estimateEmail")>()),
  getEstimateEmailHistory: vi.fn(),
}));

describe("EstimateEmailHistorySection", () => {
  it("lets keyboard users reach the scrolling table", async () => {
    vi.mocked(getEstimateEmailHistory).mockResolvedValue([
      { id: "1", sentAt: "2026-09-01T10:00:00Z", to: ["a@example.com"], cc: [], subject: "Estimate A", status: "Sent" },
    ]);
    render(<EstimateEmailHistorySection estimateId="estimate-1" />);

    expect(await screen.findByRole("region", { name: "Sent email history" })).toHaveAttribute("tabindex", "0");
  });
});
