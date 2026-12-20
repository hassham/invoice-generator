import art from "./documentArt.json";

/**
 * Artwork for the decorative templates, drawn on a 595pt wide (A4) page. The backend embeds an
 * identical copy of documentArt.json for the PDF; a test fails if the two differ.
 */
export function getDocumentArt(code: string | undefined, primaryColor: string, accentColor: string) {
  if (!code || !Object.hasOwn(art, code)) return null;
  const design = art[code as keyof typeof art];
  const paint = (text: string) => text.replaceAll("{primary}", primaryColor).replaceAll("{accent}", accentColor);
  const image = (piece: { height: number; svg: string }) =>
    `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 595 ${piece.height}">${paint(piece.svg)}</svg>`,
    )}`;
  return {
    top: image(design.top),
    bottom: image(design.bottom),
    topHeight: design.top.height,
    bottomHeight: design.bottom.height,
    paper: design.paper ? paint(design.paper) : undefined,
    padTop: design.padTop,
    padBottom: design.padBottom,
  };
}
