import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listCustomers, type Customer } from "../../lib/customers";
import { listInvoices, type InvoiceListItem } from "../../lib/invoiceList";
import { createRecurringSchedule, listRecurringSchedules, type RecurringSchedule } from "../../lib/recurring";
import { RecurringScheduleContent } from "./RecurringScheduleContent";

vi.mock("../../lib/useWorkspaceBusiness", () => ({
  useWorkspaceBusiness: () => ({ businessId: "biz-1", error: null }),
}));
vi.mock("../../lib/customers", () => ({ listCustomers: vi.fn() }));
vi.mock("../../lib/invoiceList", () => ({ listInvoices: vi.fn() }));
vi.mock("../../lib/recurring", () => ({
  listRecurringSchedules: vi.fn(),
  createRecurringSchedule: vi.fn(),
  pauseRecurringSchedule: vi.fn(),
  resumeRecurringSchedule: vi.fn(),
  cancelRecurringSchedule: vi.fn(),
}));

function customer(id: string, businessName: string, isArchived = false): Customer {
  return { id, businessName, contactName: null, isArchived } as Customer;
}

function invoice(id: string, invoiceNumber: string): InvoiceListItem {
  return { id, invoiceNumber, currency: "AUD", totalAmount: 220 } as InvoiceListItem;
}

const schedule: RecurringSchedule = {
  id: "schedule-1",
  customerId: "customer-old",
  invoiceTemplateId: "invoice-1",
  frequency: "Monthly",
  startDate: "2030-01-01",
  nextRunDate: "2030-02-01",
  autoSend: false,
  isActive: true,
  createdAt: "2030-01-01T00:00:00Z",
};

describe("RecurringScheduleContent", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(listRecurringSchedules).mockResolvedValue([]);
    vi.mocked(listCustomers).mockResolvedValue([
      customer("customer-1", "Northwind Coffee"),
      customer("customer-old", "Retired Bakery", true),
    ]);
    vi.mocked(listInvoices).mockResolvedValue({ items: [invoice("invoice-1", "INV-0001")], page: 1, pageSize: 100, totalCount: 1 });
  });

  it("creates a schedule from the customer's own invoices", async () => {
    vi.mocked(createRecurringSchedule).mockResolvedValue(schedule);
    const user = userEvent.setup();
    render(<RecurringScheduleContent />);

    await user.click(await screen.findByRole("button", { name: "Create New" }));
    const customers = screen.getByLabelText(/^Customer/);
    await within(customers).findByRole("option", { name: "Northwind Coffee" });
    // Archived customers cannot be billed.
    expect(within(customers).queryByRole("option", { name: "Retired Bakery" })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Invoice Template/)).toBeDisabled();
    expect(listInvoices).not.toHaveBeenCalled();

    await user.selectOptions(customers, "customer-1");
    await screen.findByRole("option", { name: "INV-0001 · AUD 220.00" });
    expect(listInvoices).toHaveBeenCalledWith({ page: 1, pageSize: 100, customerId: "customer-1", businessId: "biz-1" });

    await user.selectOptions(screen.getByLabelText(/^Invoice Template/), "invoice-1");
    await user.type(screen.getByLabelText(/^Start Date/), "2030-01-01");
    await user.click(screen.getByRole("button", { name: "Create Recurring Schedule" }));

    expect(createRecurringSchedule).toHaveBeenCalledWith("biz-1", expect.objectContaining({
      customerId: "customer-1", invoiceTemplateId: "invoice-1", startDate: "2030-01-01",
    }));
    expect(listCustomers).toHaveBeenCalledWith(true, "biz-1");
  });

  it("offers every page of a customer's invoices", async () => {
    vi.mocked(listInvoices)
      .mockResolvedValueOnce({ items: [invoice("invoice-1", "INV-0001")], page: 1, pageSize: 100, totalCount: 2 })
      .mockResolvedValueOnce({ items: [invoice("invoice-2", "INV-0002")], page: 2, pageSize: 100, totalCount: 2 });
    const user = userEvent.setup();
    render(<RecurringScheduleContent />);

    await user.click(await screen.findByRole("button", { name: "Create New" }));
    await screen.findByRole("option", { name: "Northwind Coffee" });
    await user.selectOptions(screen.getByLabelText(/^Customer/), "customer-1");

    expect(await screen.findByRole("option", { name: "INV-0002 · AUD 220.00" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "INV-0001 · AUD 220.00" })).toBeInTheDocument();
  });

  it("says when a customer has no invoice to repeat", async () => {
    vi.mocked(listInvoices).mockResolvedValue({ items: [], page: 1, pageSize: 100, totalCount: 0 });
    const user = userEvent.setup();
    render(<RecurringScheduleContent />);

    await user.click(await screen.findByRole("button", { name: "Create New" }));
    await screen.findByRole("option", { name: "Northwind Coffee" });
    await user.selectOptions(screen.getByLabelText(/^Customer/), "customer-1");

    expect(await screen.findByText(/no saved invoices yet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create an invoice" })).toHaveAttribute("href", "/invoice/create");
  });

  it("retries a customer list that failed to load", async () => {
    vi.mocked(listCustomers)
      .mockRejectedValueOnce(new Error("Failed to load customers."))
      .mockResolvedValueOnce([customer("customer-1", "Northwind Coffee")]);
    const user = userEvent.setup();
    render(<RecurringScheduleContent />);

    await user.click(await screen.findByRole("button", { name: "Create New" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Failed to load customers.");
    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("option", { name: "Northwind Coffee" })).toBeInTheDocument();
  });

  it("names the customer on a schedule card, even once archived", async () => {
    vi.mocked(listRecurringSchedules).mockResolvedValue([schedule]);
    render(<RecurringScheduleContent />);

    expect(await screen.findByText(/Customer: Retired Bakery/)).toBeInTheDocument();
  });

  it("reports a failed schedule load instead of saying there are none, and can try again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(listRecurringSchedules)
      .mockRejectedValueOnce(new Error("Failed to load recurring schedules."))
      .mockResolvedValue([schedule]);
    const user = userEvent.setup();
    render(<RecurringScheduleContent />);

    expect(await screen.findByText("Failed to load recurring schedules.")).toBeInTheDocument();
    expect(screen.queryByText("No recurring schedules yet.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Schedules" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("button", { name: "Schedules (1)" })).toBeInTheDocument();
    expect(screen.queryByText("Failed to load recurring schedules.")).not.toBeInTheDocument();
  });
});
