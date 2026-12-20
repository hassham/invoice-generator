using System.Text.Json;

namespace InvoiceApp.Modules.Documents.Pdf;

/// <summary>
/// Artwork for the decorative templates, from documentArt.json (an identical copy of the frontend's
/// file). Colours must already be validated hex values: they are written into the SVG as they are.
/// </summary>
internal static class DocumentArt
{
    private const int PageWidth = 595;
    private const int PageHeight = 842;

    private static readonly Dictionary<string, Design> Designs = Load();

    public static Page? For(string templateCode, string primaryColor, string accentColor)
    {
        if (!Designs.TryGetValue(templateCode, out var design))
        {
            return null;
        }

        string Paint(string text) => text.Replace("{primary}", primaryColor).Replace("{accent}", accentColor);
        var paper = design.Paper is null
            ? string.Empty
            : $"<rect width=\"{PageWidth}\" height=\"{PageHeight}\" fill=\"{Paint(design.Paper)}\"/>";
        var svg = $"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {PageWidth} {PageHeight}\">{paper}"
            + $"<g>{Paint(design.Top.Svg)}</g>"
            + $"<g transform=\"translate(0 {PageHeight - design.Bottom.Height})\">{Paint(design.Bottom.Svg)}</g></svg>";
        return new Page(svg, design.PadTop, design.PadBottom);
    }

    private static Dictionary<string, Design> Load()
    {
        using var stream = typeof(DocumentArt).Assembly.GetManifestResourceStream("documentArt.json")
            ?? throw new InvalidOperationException("documentArt.json is not embedded.");
        return JsonSerializer.Deserialize<Dictionary<string, Design>>(stream, new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
    }

    public sealed record Page(string Svg, float PadTop, float PadBottom);

    private sealed record Design(string? Paper, float PadTop, float PadBottom, Piece Top, Piece Bottom);

    private sealed record Piece(int Height, string Svg);
}
