using System.Net;
using Google;
using Google.Cloud.Storage.V1;
using InvoiceApp.Infrastructure.Businesses;
using Object = Google.Apis.Storage.v1.Data.Object;

namespace InvoiceApp.Infrastructure.Tests.Businesses;

public class GoogleCloudLogoStorageTests
{
    [Fact]
    public async Task Saved_logo_reads_back_with_its_content_type_and_is_gone_after_delete()
    {
        var client = new InMemoryStorageClient();
        var storage = new GoogleCloudLogoStorage(client, "logos");
        var businessId = Guid.NewGuid();

        await storage.SaveAsync(businessId, new MemoryStream([1, 2, 3]), "image/png", CancellationToken.None);
        await storage.SaveAsync(businessId, new MemoryStream([4, 5]), "image/webp", CancellationToken.None);
        var logo = await storage.ReadAsync(businessId, CancellationToken.None);

        Assert.Equal(new byte[] { 4, 5 }, logo!.Content);
        Assert.Equal("image/webp", logo.ContentType);
        Assert.Single(client.Objects);

        await storage.DeleteAsync(businessId, CancellationToken.None);

        Assert.Null(await storage.ReadAsync(businessId, CancellationToken.None));
    }

    [Fact]
    public async Task Deleting_a_missing_logo_does_nothing()
    {
        var storage = new GoogleCloudLogoStorage(new InMemoryStorageClient(), "logos");

        await storage.DeleteAsync(Guid.NewGuid(), CancellationToken.None);
    }

    private sealed class InMemoryStorageClient : StorageClient
    {
        public Dictionary<string, (byte[] Content, string ContentType)> Objects { get; } = [];

        private static GoogleApiException NotFound() => new("storage") { HttpStatusCode = HttpStatusCode.NotFound };

        public override Task<Object> UploadObjectAsync(string bucket, string objectName, string contentType, Stream source,
            UploadObjectOptions? options = null, CancellationToken cancellationToken = default, IProgress<Google.Apis.Upload.IUploadProgress>? progress = null)
        {
            using var copy = new MemoryStream();
            source.CopyTo(copy);
            Objects[$"{bucket}/{objectName}"] = (copy.ToArray(), contentType);
            return Task.FromResult(new Object { ContentType = contentType });
        }

        public override Task DeleteObjectAsync(string bucket, string objectName,
            DeleteObjectOptions? options = null, CancellationToken cancellationToken = default) =>
            Objects.Remove($"{bucket}/{objectName}") ? Task.CompletedTask : throw NotFound();

        public override Task<Object> DownloadObjectAsync(string bucket, string objectName, Stream destination,
            DownloadObjectOptions? options = null, CancellationToken cancellationToken = default, IProgress<Google.Apis.Download.IDownloadProgress>? progress = null)
        {
            if (!Objects.TryGetValue($"{bucket}/{objectName}", out var stored))
            {
                throw NotFound();
            }

            destination.Write(stored.Content);
            return Task.FromResult(new Object { ContentType = stored.ContentType });
        }
    }
}
