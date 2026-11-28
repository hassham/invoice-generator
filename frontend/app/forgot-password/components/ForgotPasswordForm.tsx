"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { requestPasswordReset } from "../../lib/auth";
import { AuthShell, authStyles } from "../../components/ui/AuthShell";

/**
 * FSD section 9 (Forgot Password) / IG-195: always shows the same generic confirmation regardless
 * of whether the email matched an account - matches the backend's own anti-enumeration behavior
 * (requestPasswordReset never throws for "email not found", only for a malformed request), so
 * there's nothing here that could leak which emails have accounts.
 */
export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await requestPasswordReset(email);
      setSubmitted(true);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to request a password reset.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell kicker="Account help" title="Forgot password" tone="yellow">
      {submitted ? (
        <p role="status" className="workspace-notice" data-kind="success">
          If an account exists for that email, we&apos;ve sent a link to reset your password.
        </p>
      ) : (
        <>
          <p className="mt-3 text-sm text-muted">Enter your account email and we&apos;ll send you a link to reset your password.</p>

          {error ? (
            <p role="alert" className="workspace-notice" data-kind="error">
              {error}
            </p>
          ) : null}

          <form onSubmit={handleSubmit} className={authStyles.form}>
            <div className="brand-field">
              <label htmlFor="forgot-password-email">
                Email
              </label>
              <input
                id="forgot-password-email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`workspace-button-primary ${authStyles.submit}`}
            >
              {submitting ? "Sending…" : "Send reset link"}
            </button>
          </form>
        </>
      )}

      <p className={authStyles.footnote}>
        <Link href="/login" className="workspace-link">
          Back to log in
        </Link>
      </p>
    </AuthShell>
  );
}
