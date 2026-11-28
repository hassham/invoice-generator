"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchTemplates, type Template } from "../../invoice/create/lib/templates";
import { DocumentThumbnail } from "../../invoice/create/components/DocumentThumbnail";
import { describeDocumentLayout } from "../../invoice/create/lib/documentLayouts";
import { TemplatePreviewModal } from "./TemplatePreviewModal";
import { WorkspaceState } from "../../components/ui/WorkspaceCollection";

const CARD_TINTS = ["bg-lavender", "bg-mint", "bg-yellow", "bg-pink", "bg-peach"];

/**
 * FSD section 73 (Templates Page): a standalone route for browsing templates - "Display card
 * grid," each card showing a preview / name / Free-Pro label, with Preview and Use Template
 * actions. Previously only documented in the FSD, never built (IG-204). No backend CRUD exists for
 * templates (global, GET-only catalogue - see lib/templates.ts), so "manage" here means browse +
 * preview + pick a starting point for a new invoice, not create/edit/delete.
 */
export function TemplatesGallery() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<Template | null>(null);
  const [blockedTemplateId, setBlockedTemplateId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchTemplates()
      .then((loaded) => {
        if (!cancelled) {
          setTemplates(loaded);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Failed to load templates.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return <WorkspaceState area="template" kind="loading">Loading templates…</WorkspaceState>;
  }

  if (error) {
    return <WorkspaceState area="template" kind="error">{error}</WorkspaceState>;
  }

  const sorted = [...templates].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <>
      <ul className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((template, index) => (
          <li key={template.id} className="record-card flex flex-col">
            <div className={`rounded-t-[calc(1rem-1px)] border-b border-ink p-4 ${CARD_TINTS[index % CARD_TINTS.length]}`}>
              <DocumentThumbnail templateCode={template.templateCode} />
            </div>
            <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
              <h2 className="font-display text-xl font-bold tracking-tight text-ink">{template.name}</h2>
              <span
                className={
                  template.isPremium
                    ? "rounded-full border border-ink bg-ink px-2 py-0.5 text-xs font-bold text-paper"
                    : "rounded-full border border-ink bg-paper px-2 py-0.5 text-xs font-bold text-ink"
                }
              >
                {template.isPremium ? "Pro" : "Free"}
              </span>
            </div>

            {describeDocumentLayout(template.templateCode) && (
              <p className="mt-1 px-4 text-sm text-muted">{describeDocumentLayout(template.templateCode)}</p>
            )}
            <div className="mt-auto flex flex-wrap gap-3 p-4">
              <button
                type="button"
                onClick={() => setPreviewTemplate(template)}
                className="workspace-button-secondary"
              >
                Preview
              </button>
              {template.isPremium ? (
                <button
                  type="button"
                  onClick={() => setBlockedTemplateId(template.id)}
                  className="workspace-button-primary opacity-50"
                >
                  Use Template
                </button>
              ) : (
                <Link
                  href={`/invoice/create?template=${encodeURIComponent(template.templateCode)}`}
                  className="workspace-button-primary"
                >
                  Use Template
                </Link>
              )}
            </div>

            {blockedTemplateId === template.id ? (
              <p role="alert" className="mx-4 mb-4 rounded-xl border border-ink bg-yellow px-3 py-2 text-sm font-semibold text-ink">
                Upgrade to Pro to use this template.
              </p>
            ) : null}
          </li>
        ))}
      </ul>

      {previewTemplate ? (
        <TemplatePreviewModal template={previewTemplate} onClose={() => setPreviewTemplate(null)} />
      ) : null}
    </>
  );
}
