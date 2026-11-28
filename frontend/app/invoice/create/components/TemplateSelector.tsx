import { useState } from "react";
import { DocumentThumbnail } from "./DocumentThumbnail";
import type { Template } from "../lib/templates";

interface TemplateSelectorProps {
  templates: Template[];
  selectedTemplateId: string;
  loading: boolean;
  error: string | null;
  onSelect: (templateId: string) => void;
}

/**
 * FSD section 33 (Template Selection). Presentational only - CreateInvoiceEditor.tsx owns the
 * fetch, consistent with every other section keeping its data at the top level.
 *
 * FSD section 79 ("If Free user clicks Pro feature: Display upgrade modal"): no subscription
 * system exists yet (section 77 is explicitly "Future MVP+") and none of the launch templates are
 * currently marked premium, so this path is unreachable with live data today - but it's wired
 * correctly against `isPremium` so it's ready once that changes, rather than skipped.
 */
export function TemplateSelector({ templates, selectedTemplateId, loading, error, onSelect }: TemplateSelectorProps) {
  const [upgradeMessageFor, setUpgradeMessageFor] = useState<string | null>(null);

  const handleCardClick = (template: Template) => {
    if (template.isPremium) {
      setUpgradeMessageFor(template.id);
      return;
    }
    setUpgradeMessageFor(null);
    onSelect(template.id);
  };

  if (loading) {
    return <p className="text-sm text-muted">Loading templates…</p>;
  }

  if (error) {
    return <p className="text-sm text-status-overdue-fg">{error}</p>;
  }

  return (
    <fieldset>
      <legend className="text-base font-semibold text-ink">Template</legend>
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {templates.map((template) => {
          const selected = template.id === selectedTemplateId;
          return (
            <button
              key={template.id}
              type="button"
              aria-pressed={selected}
              onClick={() => handleCardClick(template)}
              className={
                selected
                  ? "rounded-xl border-2 border-ink bg-accent p-2 text-left shadow-[0_3px_0_var(--color-ink)]"
                  : "rounded-xl border border-border bg-paper p-2 text-left hover:border-ink"
              }
            >
              <DocumentThumbnail templateCode={template.templateCode} />
              <p className="mt-2 flex items-center gap-1 text-sm font-medium text-ink">
                {template.name}
                {template.isPremium ? (
                  <span className="rounded-full bg-ink px-1.5 py-0.5 text-xs font-bold text-paper">Pro</span>
                ) : null}
              </p>
            </button>
          );
        })}
      </div>
      {upgradeMessageFor ? (
        <p role="alert" className="mt-3 text-sm text-ink">
          Upgrade to Pro to use this template.
        </p>
      ) : null}
    </fieldset>
  );
}
