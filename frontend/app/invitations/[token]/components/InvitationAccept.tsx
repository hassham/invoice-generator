"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { setSelectedBusinessId } from "../../../lib/business";
import { t } from "../../../lib/messages";
import { acceptInvitation, getInvitation, TeamApiError, type InvitationPreview } from "../../../lib/teamInvitations";
import { AuthShell, authStyles } from "../../../components/ui/AuthShell";

interface InvitationAcceptProps {
  token: string;
}

/**
 * IG-297 / IG-298: the invitee opens the emailed link. They must be signed in with the invited email:
 * a signed-out visitor is asked to sign in or create an account, and someone signed in with a
 * different address is told the invitation was sent elsewhere. All visible text comes from the message
 * catalogue (IG-241).
 */
export function InvitationAccept({ token }: InvitationAcceptProps) {
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [joined, setJoined] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getInvitation(token)
      .then((loaded) => {
        if (!cancelled) setPreview(loaded);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof TeamApiError && err.status === 401) {
          setNeedsSignIn(true);
        } else {
          setError(err instanceof Error ? err.message : t("invitation.error.load"));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleAccept = async () => {
    setAccepting(true);
    setError(null);
    try {
      const accepted = await acceptInvitation(token);
      setSelectedBusinessId(accepted.businessId);
      setJoined(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("invitation.error.accept"));
    } finally {
      setAccepting(false);
    }
  };

  const kicker = t("invitation.kicker");

  if (needsSignIn) {
    return (
      <AuthShell kicker={kicker} title={t("invitation.signIn.title")} intro={<p>{t("invitation.signIn.body")}</p>}>
        <div className={authStyles.actions}>
          <Link href="/login" className="workspace-button-primary">
            {t("invitation.signIn.button")}
          </Link>
          <Link href="/signup" className="workspace-button-secondary">
            {t("invitation.signIn.createAccount")}
          </Link>
        </div>
      </AuthShell>
    );
  }

  if (joined && preview) {
    return (
      <AuthShell
        kicker={kicker}
        tone="mint"
        art="invoice"
        title={t("invitation.joined.title", { businessName: preview.businessName })}
        intro={<p>{t("invitation.joined.body", { businessName: preview.businessName })}</p>}
      >
        <div className={authStyles.actions}>
          <Link href="/dashboard" className="workspace-button-primary">
            {t("invitation.joined.dashboard")}
          </Link>
        </div>
      </AuthShell>
    );
  }

  if (error && !preview) {
    return (
      <AuthShell kicker={kicker} tone="yellow" art="lost" title={t("invitation.unavailable.title")}>
        <p role="alert" className="workspace-notice" data-kind="error">{error}</p>
      </AuthShell>
    );
  }

  if (!preview) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <p role="status" className="workspace-state">{t("invitation.loading")}</p>
      </div>
    );
  }

  return (
    <AuthShell
      kicker={kicker}
      title={t("invitation.join.title", { businessName: preview.businessName })}
      intro={<p>{t("invitation.join.body", { businessName: preview.businessName })}</p>}
    >
      {error ? <p role="alert" className="workspace-notice" data-kind="error">{error}</p> : null}
      <div className={authStyles.actions}>
        <button type="button" onClick={() => void handleAccept()} disabled={accepting} className="workspace-button-primary">
          {accepting ? t("invitation.join.accepting") : t("invitation.join.accept")}
        </button>
      </div>
    </AuthShell>
  );
}
