const DOCUMENT_LAYOUTS = {
  studio: { description: "Editorial heading and a soft colour panel" },
  ledger: { description: "Compact, ruled and easy to print" },
  horizon: { description: "Split header and a prominent total" },
  bold: { description: "Oversized title with strong colour rules" },
  grid: { description: "Every figure boxed in a clear grid" },
  bookends: { description: "Colour bands across the top and bottom" },
  masthead: { description: "Solid colour heading block" },
  margin: { description: "Colour stripe down the left edge" },
  typewriter: { description: "Monospaced and boxed, like a typed bill" },
  wave: { description: "Flowing waves along the top and bottom" },
  heritage: { description: "Parchment paper with classic flourishes" },
  orbit: { description: "Bold rings in the corners" },
  bloom: { description: "Soft overlapping circles" },
} as const;

type DocumentLayout = keyof typeof DOCUMENT_LAYOUTS;

export function getDocumentLayout(code?: string): DocumentLayout | "legacy" {
  return code && Object.hasOwn(DOCUMENT_LAYOUTS, code) ? (code as DocumentLayout) : "legacy";
}

export function describeDocumentLayout(code: string): string | undefined {
  const layout = getDocumentLayout(code);
  return layout === "legacy" ? undefined : DOCUMENT_LAYOUTS[layout].description;
}
