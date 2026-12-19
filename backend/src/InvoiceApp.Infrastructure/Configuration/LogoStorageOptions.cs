namespace InvoiceApp.Infrastructure.Configuration;

/// <summary>Where business logos are kept. Local disk unless a host without a persistent disk
/// sets <see cref="Provider"/> to <see cref="GoogleCloud"/>.</summary>
public sealed class LogoStorageOptions
{
    public const string SectionName = "LogoStorage";
    public const string Local = "Local";
    public const string GoogleCloud = "GoogleCloud";

    public string Provider { get; set; } = Local;

    public string Bucket { get; set; } = string.Empty;
}
