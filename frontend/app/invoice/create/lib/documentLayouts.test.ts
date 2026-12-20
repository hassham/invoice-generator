import { describe, expect, it } from "vitest";
import { describeDocumentLayout, getDocumentLayout } from "./documentLayouts";
import { getDefaultCustomization, readableTextOn } from "./templateCustomization";
import { getDocumentArt } from "./documentArt";

describe("document layouts", () => {
  it.each(["bold", "grid", "bookends", "masthead", "margin", "typewriter", "wave", "heritage", "orbit", "bloom"])("knows the %s layout", (code) => {
    expect(getDocumentLayout(code)).toBe(code);
    expect(describeDocumentLayout(code)).toBeTruthy();
    expect(getDefaultCustomization(code).accentColor).not.toBe(getDefaultCustomization("classic").accentColor);
  });

  it("treats unknown codes, including object property names, as the original layout", () => {
    expect(getDocumentLayout("toString")).toBe("legacy");
    expect(getDocumentLayout(undefined)).toBe("legacy");
  });

  it.each(["wave", "heritage", "orbit", "bloom"])("paints the %s artwork in the chosen colours", (code) => {
    const art = getDocumentArt(code, "#112233", "#445566")!;
    const drawn = decodeURIComponent(art.top + art.bottom);
    expect(drawn).toContain("#445566");
    expect(drawn).not.toMatch(/\{(primary|accent)\}/);
  });

  it("has no artwork for plain designs", () => {
    expect(getDocumentArt("grid", "#112233", "#445566")).toBeNull();
  });

  it("picks readable text for a solid block of colour", () => {
    expect(readableTextOn("#4B327A")).toBe("#ffffff");
    expect(readableTextOn("#FFF2B0")).toBe("#171717");
  });
});
