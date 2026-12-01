using System.Globalization;

namespace InvoiceApp.Application.Formatting;

/// <summary>
/// How money and dates are written for people: on PDFs, in emails and in error messages. The
/// frontend's app/lib/format.ts follows the same rules - change both together. Machine-readable
/// output (CSV exports, the API itself) is deliberately not formatted with this.
/// </summary>
public static class DisplayFormat
{
    private static readonly CultureInfo Culture = CultureInfo.InvariantCulture;

    /// <summary>"2,387.00"</summary>
    public static string Amount(decimal amount) => amount.ToString("N2", Culture);

    /// <summary>"AUD 2,387.00", or "-AUD 10.00". The code, not a symbol, so currencies that share
    /// "$" cannot be confused.</summary>
    public static string Money(decimal amount, string? currency)
    {
        if (string.IsNullOrWhiteSpace(currency))
        {
            return Amount(amount);
        }

        var rounded = Math.Round(amount, 2, MidpointRounding.AwayFromZero);
        var sign = rounded < 0 ? "-" : string.Empty;
        return $"{sign}{currency} {Amount(Math.Abs(rounded))}";
    }

    /// <summary>"26 Nov 2026"</summary>
    public static string Date(DateOnly date) => date.ToString("d MMM yyyy", Culture);

    /// <summary>A revenue report's period key ("2026-11", "2026-Q4" or "2026") as a reader would
    /// write it.</summary>
    public static string Period(string key)
    {
        if (DateOnly.TryParseExact(key, "yyyy-MM", Culture, DateTimeStyles.None, out var month))
        {
            return month.ToString("MMM yyyy", Culture);
        }

        return key.Length == 7 && key[4..6] == "-Q" ? $"{key[5..]} {key[..4]}" : key;
    }
}
