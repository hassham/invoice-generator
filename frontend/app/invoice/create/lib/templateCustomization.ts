export type HeaderStyle = "Banner" | "Bordered" | "Plain";

export interface TemplateCustomization {
  primaryColor: string;
  accentColor: string;
  font: string;
  headerStyle: HeaderStyle;
}

/** FSD section 34: no external font loading exists anywhere in this app - these are CSS-safe stacks, not web fonts. */
export const FONT_OPTIONS = [
  { value: "Arial, Helvetica, sans-serif", label: "Sans Serif" },
  { value: "Georgia, 'Times New Roman', serif", label: "Serif" },
  { value: "'Courier New', monospace", label: "Monospace" },
];

export const HEADER_STYLE_OPTIONS: HeaderStyle[] = ["Banner", "Bordered", "Plain"];

/** IG-39's 3-variant palette (lib/templateStyles.ts), re-expressed as hex values so it can drive inline styles instead of static Tailwind classes. */
const TEMPLATE_DEFAULT_COLORS: Record<string, Pick<TemplateCustomization, "primaryColor" | "accentColor"> & Partial<Pick<TemplateCustomization, "font" | "headerStyle">>> = {
  classic: { primaryColor: "#0f172a", accentColor: "#0f172a" },
  modern: { primaryColor: "#2563eb", accentColor: "#1d4ed8" },
  minimal: { primaryColor: "#ffffff", accentColor: "#0f172a" },
  studio: { primaryColor: "#CFE9E0", accentColor: "#1C584A", font: FONT_OPTIONS[1].value, headerStyle: "Plain" },
  ledger: { primaryColor: "#F1F2F3", accentColor: "#303640", headerStyle: "Plain" },
  horizon: { primaryColor: "#DDE8F8", accentColor: "#213E69", headerStyle: "Bordered" },
  bold: { primaryColor: "#FBE9E2", accentColor: "#B4391F", headerStyle: "Plain" },
  grid: { primaryColor: "#2F5E9E", accentColor: "#2F5E9E", headerStyle: "Plain" },
  bookends: { primaryColor: "#3B6FB6", accentColor: "#1F3F6E", headerStyle: "Banner" },
  masthead: { primaryColor: "#E6E0F5", accentColor: "#4B327A", headerStyle: "Plain" },
  margin: { primaryColor: "#DFF1EC", accentColor: "#0F6B5C", headerStyle: "Plain" },
  typewriter: { primaryColor: "#EDEDED", accentColor: "#171717", font: FONT_OPTIONS[2].value, headerStyle: "Plain" },
  wave: { primaryColor: "#9ED8F0", accentColor: "#1673A6", headerStyle: "Plain" },
  heritage: { primaryColor: "#FBF3DC", accentColor: "#6B4E23", font: FONT_OPTIONS[1].value, headerStyle: "Plain" },
  orbit: { primaryColor: "#F2C14E", accentColor: "#C8372D", headerStyle: "Plain" },
  bloom: { primaryColor: "#FBD9E1", accentColor: "#8E3B6A", headerStyle: "Plain" },
};

/** Falls back to Classic's colors for an empty or unrecognized template code, same convention as IG-39's getTemplateStyle. */
export function getDefaultCustomization(templateCode: string): TemplateCustomization {
  const colors = TEMPLATE_DEFAULT_COLORS[templateCode] ?? TEMPLATE_DEFAULT_COLORS.classic;
  return { font: FONT_OPTIONS[0].value, headerStyle: "Banner", ...colors };
}

const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;

/** Text colour that stays readable on a solid block of a user-chosen colour. Mirrored in InvoicePdfDocument. */
export function readableTextOn(color: string): "#ffffff" | "#171717" {
  if (!HEX_COLOR_PATTERN.test(color)) return "#ffffff";
  const [r, g, b] = [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#171717" : "#ffffff";
}

/**
 * FSD section 34: "Invalid customisation values are rejected or normalized safely." The picker UI
 * (native color input, fixed-option selects) can't normally produce an invalid value itself, so
 * this exists to guard a future load-from-storage path (once IG-7 persistence lands) rather than
 * anything reachable through today's UI - any out-of-range field silently falls back to the
 * current template's own default instead of erroring.
 */
export function sanitizeTemplateCustomization(
  customization: TemplateCustomization,
  templateCode: string,
): TemplateCustomization {
  const fallback = getDefaultCustomization(templateCode);
  return {
    primaryColor: HEX_COLOR_PATTERN.test(customization.primaryColor) ? customization.primaryColor : fallback.primaryColor,
    accentColor: HEX_COLOR_PATTERN.test(customization.accentColor) ? customization.accentColor : fallback.accentColor,
    font: FONT_OPTIONS.some((option) => option.value === customization.font) ? customization.font : fallback.font,
    headerStyle: HEADER_STYLE_OPTIONS.includes(customization.headerStyle) ? customization.headerStyle : fallback.headerStyle,
  };
}
