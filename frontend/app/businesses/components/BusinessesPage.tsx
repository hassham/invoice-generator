"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { createBusiness, listBusinesses, type BusinessProfile } from "../../lib/business";
import { useSelectedBusiness } from "../../lib/BusinessContext";
import { WorkspaceHeading, WorkspaceState } from "../../components/ui/WorkspaceCollection";
import { RecordFormLayout, RecordFormSection } from "../../components/ui/WorkspaceRecordForm";

type LoadState = "loading" | "loaded" | "error";

interface NewBusinessValues {
  businessName: string;
  country: string;
  defaultCurrency: string;
}

const EMPTY_VALUES: NewBusinessValues = { businessName: "", country: "AU", defaultCurrency: "AUD" };

/**
 * IG-295: lists the account's businesses, lets the user pick which one the app works on (persisted
 * via BusinessContext), and creates new ones. Each business has its own profile and numbering; the
 * create form asks only for what a new business can't do without, and the rest is editable later
 * from the business profile settings.
 */
export function BusinessesPage() {
  const { selectedBusinessId, selectBusiness } = useSelectedBusiness();
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [businesses, setBusinesses] = useState<BusinessProfile[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [values, setValues] = useState<NewBusinessValues>(EMPTY_VALUES);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    listBusinesses()
      .then((loaded) => {
        setBusinesses(loaded);
        setLoadState("loaded");
      })
      .catch(() => setLoadState("error"));
  }, []);

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    setSubmitting(true);

    try {
      const created = await createBusiness({
        businessName: values.businessName.trim(),
        country: values.country.trim().toUpperCase(),
        defaultCurrency: values.defaultCurrency.trim().toUpperCase(),
      });
      setBusinesses((current) => [...current, created]);
      selectBusiness(created.id);
      setValues(EMPTY_VALUES);
      setShowCreate(false);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Failed to create your business.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loadState === "loading") {
    return <WorkspaceState area="business" kind="loading">Loading your businesses…</WorkspaceState>;
  }

  if (loadState === "error") {
    return (
      <WorkspaceState area="business" kind="error">
        We couldn&apos;t load your businesses. Please refresh the page to try again.
      </WorkspaceState>
    );
  }

  return (
    <div>
      <WorkspaceHeading
        area="business"
        eyebrow="Workspace / Businesses"
        title="Your businesses"
        description="Each business keeps its own profile, numbering and documents."
        actions={
          <>
            {/* IG-239: team invitations are managed per selected business. */}
            <Link href="/settings/team" className="workspace-button-secondary min-h-11">
              Manage team
            </Link>
            {showCreate ? null : (
              <button type="button" onClick={() => setShowCreate(true)} className="workspace-button-primary min-h-11">
                New business
              </button>
            )}
          </>
        }
      />

      {showCreate ? (
        <form onSubmit={handleCreate} aria-label="New business" className="record-edit-sheet">
          <RecordFormLayout kind="business">
            <RecordFormSection number="01" title="New business" description="Only the essentials now. Everything else lives in its business profile.">
              <div className="flex flex-col gap-4">
                <div className="brand-field">
                  <label htmlFor="new-business-name">Business name</label>
                  <input
                    id="new-business-name"
                    type="text"
                    required
                    maxLength={200}
                    value={values.businessName}
                    onChange={(event) => setValues({ ...values, businessName: event.target.value })}
                  />
                </div>

                <div className="brand-grid">
                  <div className="brand-field">
                    <label htmlFor="new-business-country">Country code</label>
                    <input
                      id="new-business-country"
                      type="text"
                      required
                      minLength={2}
                      maxLength={2}
                      value={values.country}
                      onChange={(event) => setValues({ ...values, country: event.target.value })}
                      className="uppercase"
                    />
                  </div>
                  <div className="brand-field">
                    <label htmlFor="new-business-currency">Currency code</label>
                    <input
                      id="new-business-currency"
                      type="text"
                      required
                      minLength={3}
                      maxLength={3}
                      value={values.defaultCurrency}
                      onChange={(event) => setValues({ ...values, defaultCurrency: event.target.value })}
                      className="uppercase"
                    />
                  </div>
                </div>

                {submitError ? (
                  <p role="alert" className="workspace-notice" data-kind="error">
                    {submitError}
                  </p>
                ) : null}
              </div>
            </RecordFormSection>

            <div className="flex flex-wrap justify-end gap-3 border-t border-border p-4">
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false);
                  setSubmitError(null);
                }}
                className="workspace-button-secondary"
              >
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="workspace-button-primary">
                {submitting ? "Creating…" : "Create business"}
              </button>
            </div>
          </RecordFormLayout>
        </form>
      ) : null}

      <ul className="record-list">
        {businesses.map((business) => {
          const isSelected = business.id === selectedBusinessId;
          return (
            <li key={business.id} className="record-card" data-tone={isSelected ? "mint" : undefined}>
              <div className="record-card-head">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">{business.businessName}</h2>
                </div>
                {isSelected ? (
                  <span className="rounded-full border border-ink bg-accent px-2.5 py-0.5 text-xs font-bold text-ink">
                    Selected
                  </span>
                ) : null}
              </div>
              <p className="record-card-body text-muted">
                {business.country} · {business.defaultCurrency} · Next invoice {business.invoicePrefix}
                {String(business.nextInvoiceNumber).padStart(business.invoiceNumberPadding, "0")}
              </p>
              <div className="record-card-actions">
                {isSelected ? null : (
                  <button type="button" onClick={() => selectBusiness(business.id)} className="workspace-button-secondary">
                    Use {business.businessName}
                  </button>
                )}
                <Link href="/settings/business" onClick={() => selectBusiness(business.id)} className="workspace-button-secondary">
                  Edit profile
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
