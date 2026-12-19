namespace InvoiceApp.Infrastructure.Configuration;

/// <summary>
/// How the daily jobs (recurring invoices, reminders) are triggered. An always-on server runs them
/// inside the API. A host that stops the process when idle cannot, so it turns
/// <see cref="RunInProcess"/> off and has a scheduler call the job endpoints with
/// <see cref="Secret"/>.
/// </summary>
public sealed class JobOptions
{
    public const string SectionName = "Jobs";

    public bool RunInProcess { get; set; } = true;

    /// <summary>Blank (the default) means the job endpoints do not exist.</summary>
    public string Secret { get; set; } = string.Empty;
}
