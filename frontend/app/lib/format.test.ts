import { describe, expect, it } from "vitest";
import { formatAmount, formatDate, formatDateTime, formatMoney, formatPeriod } from "./format";

describe("formatMoney", () => {
  it.each([
    [2387, "AUD", "AUD 2,387.00"],
    [1234567.5, "USD", "USD 1,234,567.50"],
    [0, "AUD", "AUD 0.00"],
    [-10, "AUD", "-AUD 10.00"],
    [-0.001, "AUD", "AUD 0.00"],
    [1500, "", "1,500.00"],
  ])("writes %s %s as %s", (amount, currency, expected) => {
    expect(formatMoney(amount, currency)).toBe(expected);
  });

  it("writes an amount on its own with the same grouping", () => {
    expect(formatAmount(1500)).toBe("1,500.00");
  });
});

describe("formatDate", () => {
  it("writes a calendar date as day, short month and year without shifting it", () => {
    expect(formatDate("2026-09-05")).toBe("5 Sep 2026");
    expect(formatDate("2026-06-30")).toBe("30 Jun 2026");
  });

  it("writes the local date of a timestamp", () => {
    expect(formatDate(new Date(2026, 10, 26, 15, 4).toISOString())).toBe("26 Nov 2026");
  });

  it("leaves text it cannot read as it is", () => {
    expect(formatDate("")).toBe("");
    expect(formatDate("2026-13-01")).toBe("2026-13-01");
    expect(formatDate("soon")).toBe("soon");
  });
});

describe("formatDateTime", () => {
  it.each([
    [new Date(2026, 10, 26, 0, 5), "26 Nov 2026, 12:05 am"],
    [new Date(2026, 10, 26, 12, 0), "26 Nov 2026, 12:00 pm"],
    [new Date(2026, 10, 26, 15, 4), "26 Nov 2026, 3:04 pm"],
  ])("writes the local date and time", (value, expected) => {
    expect(formatDateTime(value.toISOString())).toBe(expected);
  });

  it("leaves text it cannot read as it is", () => {
    expect(formatDateTime("never")).toBe("never");
  });
});

describe("formatPeriod", () => {
  it.each([
    ["2026-11", "Nov 2026"],
    ["2026-Q4", "Q4 2026"],
    ["2026", "2026"],
  ])("writes the report period %s as %s", (key, expected) => {
    expect(formatPeriod(key)).toBe(expected);
  });
});
