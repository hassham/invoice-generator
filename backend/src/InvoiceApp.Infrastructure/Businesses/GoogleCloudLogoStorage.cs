using System.Net;
using Google;
using Google.Cloud.Storage.V1;
using InvoiceApp.Application.Businesses;

namespace InvoiceApp.Infrastructure.Businesses;

/// <summary>
/// Logos in a Google Cloud Storage bucket, for hosts whose disk does not survive a restart. The
/// bucket stays private: the API reads the object and serves it, exactly as for local disk.
/// </summary>
public sealed class GoogleCloudLogoStorage(StorageClient client, string bucket) : IBusinessLogoStorage
{
    private static readonly string[] ContentTypes = ["image/jpeg", "image/png", "image/webp"];

    // One object per business whatever the format; the object carries its own content type.
    private static string ObjectName(Guid businessId) => $"business-logos/{businessId}";

    public async Task SaveAsync(Guid businessId, Stream content, string contentType, CancellationToken cancellationToken)
    {
        if (!ContentTypes.Contains(contentType))
        {
            throw new ArgumentException($"Unsupported logo type '{contentType}'.", nameof(contentType));
        }

        await client.UploadObjectAsync(bucket, ObjectName(businessId), contentType, content, cancellationToken: cancellationToken);
    }

    public async Task DeleteAsync(Guid businessId, CancellationToken cancellationToken)
    {
        try
        {
            await client.DeleteObjectAsync(bucket, ObjectName(businessId), cancellationToken: cancellationToken);
        }
        catch (GoogleApiException exception) when (exception.HttpStatusCode == HttpStatusCode.NotFound)
        {
            // No logo to remove.
        }
    }

    public async Task<BusinessLogoFile?> ReadAsync(Guid businessId, CancellationToken cancellationToken)
    {
        using var buffer = new MemoryStream();
        try
        {
            var downloaded = await client.DownloadObjectAsync(bucket, ObjectName(businessId), buffer, cancellationToken: cancellationToken);
            return new BusinessLogoFile(buffer.ToArray(), downloaded.ContentType);
        }
        catch (GoogleApiException exception) when (exception.HttpStatusCode == HttpStatusCode.NotFound)
        {
            return null;
        }
    }
}
