/**
 * How money and dates are written on every screen. The server writes PDFs, emails and error
 * messages the same way (InvoiceApp.Application/Formatting/DisplayFormat.cs) - change both together.
 */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const grouped = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function signedParts(amount: number): { sign: string; digits: string } {
  const digits = grouped.format(Math.abs(amount));
  return { sign: amount < 0 && digits !== "0.00" ? "-" : "", digits };
}

/** "2,387.00" */
export function formatAmount(amount: number): string {
  const { sign, digits } = signedParts(amount);
  return sign + digits;
}

/** "AUD 2,387.00", or "-AUD 10.00". The code, not a symbol, so currencies that share "$" cannot be
 * confused. */
export function formatMoney(amount: number, currency: string): string {
  const { sign, digits } = signedParts(amount);
  return currency ? `${sign}${currency} ${digits}` : sign + digits;
}

function dayMonthYear(day: number, month: number, year: number): string {
  return `${day} ${MONTHS[month]} ${year}`;
}

/** "26 Nov 2026", from a calendar date ("2026-11-26") or a timestamp. Anything else, such as a
 * date still being typed, is returned unchanged. */
export function formatDate(value: string): string {
  const calendar = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (calendar) {
    const [, year, month, day] = calendar.map(Number);
    // A calendar date has no time zone, so its parts are used as written.
    return month >= 1 && month <= 12 && day >= 1 && day <= 31 ? dayMonthYear(day, month - 1, year) : value;
  }

  const instant = /^\d{4}-\d{2}-\d{2}T/.test(value) ? new Date(value) : null;
  return instant && !Number.isNaN(instant.valueOf())
    ? dayMonthYear(instant.getDate(), instant.getMonth(), instant.getFullYear())
    : value;
}

/** "26 Nov 2026, 3:04 pm" in the reader's own time zone. */
export function formatDateTime(value: string): string {
  const instant = new Date(value);
  if (Number.isNaN(instant.valueOf())) {
    return value;
  }

  const hours = instant.getHours();
  const minutes = String(instant.getMinutes()).padStart(2, "0");
  return `${dayMonthYear(instant.getDate(), instant.getMonth(), instant.getFullYear())}, ${hours % 12 || 12}:${minutes} ${hours < 12 ? "am" : "pm"}`;
}

/** A revenue report's period key ("2026-11", "2026-Q4" or "2026") as a reader would write it. */
export function formatPeriod(key: string): string {
  const month = /^(\d{4})-(\d{2})$/.exec(key);
  if (month) {
    const name = MONTHS[Number(month[2]) - 1];
    return name ? `${name} ${month[1]}` : key;
  }

  const quarter = /^(\d{4})-(Q[1-4])$/.exec(key);
  return quarter ? `${quarter[2]} ${quarter[1]}` : key;
}
