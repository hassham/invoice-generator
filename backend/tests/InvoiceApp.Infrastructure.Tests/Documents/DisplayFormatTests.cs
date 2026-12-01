using System.Globalization;
using InvoiceApp.Application.Formatting;

namespace InvoiceApp.Infrastructure.Tests.Documents;

/// <summary>PDFs, emails and error messages write money and dates the way the screens do.</summary>
public class DisplayFormatTests
{
    [Theory]
    [InlineData(2387, "AUD", "AUD 2,387.00")]
    [InlineData(1234567.5, "USD", "USD 1,234,567.50")]
    [InlineData(0, "AUD", "AUD 0.00")]
    [InlineData(-10, "AUD", "-AUD 10.00")]
    [InlineData(1500, "", "1,500.00")]
    [InlineData(1500, null, "1,500.00")]
    public void Money_is_the_currency_code_then_a_grouped_amount(double amount, string? currency, string expected) =>
        Assert.Equal(expected, DisplayFormat.Money((decimal)amount, currency));

    [Fact]
    public void Dates_are_day_short_month_year_whatever_the_server_language_is()
    {
        var previous = CultureInfo.CurrentCulture;
        try
        {
            CultureInfo.CurrentCulture = CultureInfo.GetCultureInfo("de-DE");

            Assert.Equal("5 Sep 2026", DisplayFormat.Date(new DateOnly(2026, 9, 5)));
            Assert.Equal("AUD 2,387.00", DisplayFormat.Money(2387m, "AUD"));
        }
        finally
        {
            CultureInfo.CurrentCulture = previous;
        }
    }

    [Theory]
    [InlineData("2026-11", "Nov 2026")]
    [InlineData("2026-Q4", "Q4 2026")]
    [InlineData("2026", "2026")]
    public void Report_periods_read_like_dates(string key, string expected) =>
        Assert.Equal(expected, DisplayFormat.Period(key));
}
