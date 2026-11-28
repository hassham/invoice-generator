"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { resetPassword } from "../../lib/auth";
import { AuthShell, authStyles } from "../../components/ui/AuthShell";

/**
 * FSD section 9 (Reset Password) / IG-195. A real emailed link would carry both `email` and
 * `token` in its query string (the dev-only log stub - IPasswordResetEmailSender - only ever
 * prints the raw token, not a full link, so email is also collected as an editable field rather
 * than assumed to always arrive pre-filled).
 */
export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [token, setToken] = useState(searchParams.get("token") ?? "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (newPassword !== confirmPassword) {
      setError("New password and confirm password must match.");
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword({ email, token, newPassword, confirmPassword });
      setSubmitted(true);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to reset your password.");
      setSubmitting(false);
    }
  };

  return (
    <AuthShell kicker="Account help" title="Reset password" tone="yellow">
      {submitted ? (
        <>
          <p role="status" className="workspace-notice" data-kind="success">
            Your password has been reset.
          </p>
          <button
            type="button"
            onClick={() => router.push("/login")}
            className={`workspace-button-primary mt-5 ${authStyles.submit}`}
          >
            Log in
          </button>
        </>
      ) : (
        <>
          <p className="mt-3 text-sm text-muted">Enter the reset link details along with your new password.</p>

          {error ? (
            <p role="alert" className="workspace-notice" data-kind="error">
              {error}
            </p>
          ) : null}

          <form onSubmit={handleSubmit} className={authStyles.form}>
            <div className="brand-field">
              <label htmlFor="reset-password-email">
                Email
              </label>
              <input
                id="reset-password-email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>

            <div className="brand-field">
              <label htmlFor="reset-password-token">
                Reset token
              </label>
              <input
                id="reset-password-token"
                type="text"
                required
                value={token}
                onChange={(event) => setToken(event.target.value)}
              />
            </div>

            <div className="brand-field">
              <label htmlFor="reset-password-new">
                New password
              </label>
              <input
                id="reset-password-new"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
              <p className="brand-help">At least 8 characters, with an uppercase letter, a lowercase letter and a number.</p>
            </div>

            <div className="brand-field">
              <label htmlFor="reset-password-confirm">
                Confirm new password
              </label>
              <input
                id="reset-password-confirm"
                type="password"
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`workspace-button-primary ${authStyles.submit}`}
            >
              {submitting ? "Resetting…" : "Reset password"}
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
