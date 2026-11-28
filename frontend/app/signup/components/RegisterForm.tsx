"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { googleLoginUrl, registerAccount } from "../../lib/auth";
import { loadPendingGateAction } from "../../lib/pendingGateAction";
import { AuthShell, authStyles } from "../../components/ui/AuthShell";

/**
 * FSD section 7/7.1 (Registration). Password complexity (uppercase/lowercase/digit/8+ chars) is
 * enforced server-side only (backend/src/InvoiceApp.Modules.Identity/Registration/
 * RegistrationRequestValidator.cs deliberately doesn't duplicate Identity's PasswordOptions, so
 * the two rule sets can't drift) - this form mirrors that by showing the rule as a hint rather
 * than a client-side gate, and surfaces the server's own message if it's violated. The one rule
 * checked client-side (passwords matching) mirrors a check the validator already makes too, so
 * it isn't a new rule - just a short-circuit that avoids a round trip for the most common typo.
 */
export function RegisterForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Password and confirm password must match.");
      return;
    }

    setSubmitting(true);
    try {
      await registerAccount({
        email,
        password,
        confirmPassword,
        name: name.trim().length > 0 ? name : null,
      });
      // IG-31 / FSD section 37: a pending Download PDF/Print request (IG-30's account gate) means
      // this registration was triggered from the invoice editor - return there instead of the
      // homepage so the preserved invoice is what the visitor actually sees next. Otherwise,
      // FSD section 116: send a fresh registration into the guided (skippable) onboarding wizard.
      window.location.href = loadPendingGateAction() ? "/invoice/create" : "/onboarding";
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to create your account.");
      setSubmitting(false);
    }
  };

  return (
    <AuthShell kicker="Free to start" title="Sign up" tone="mint">
      {error ? (
        <p role="alert" className="workspace-notice" data-kind="error">
          {error}
        </p>
      ) : null}

      <form onSubmit={handleSubmit} className={authStyles.form}>
        <div className="brand-field">
          <label htmlFor="signup-email">
            Email
          </label>
          <input
            id="signup-email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>

        <div className="brand-field">
          <label htmlFor="signup-name">
            Name <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="signup-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        <div className="brand-field">
          <label htmlFor="signup-password">
            Password
          </label>
          <input
            id="signup-password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <p className="brand-help">
            At least 8 characters, with an uppercase letter, a lowercase letter and a number.
          </p>
        </div>

        <div className="brand-field">
          <label htmlFor="signup-confirm-password">
            Confirm password
          </label>
          <input
            id="signup-confirm-password"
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
          {submitting ? "Creating account…" : "Sign up"}
        </button>
      </form>

      <div className={authStyles.divider}>or</div>

      {/* IG-196: a plain <a href>, not a click handler - GET /api/v1/auth/google/login must be a
          genuine full-page navigation to trigger its 302 challenge redirect to Google. */}
      <a
        href={googleLoginUrl()}
        className={`workspace-button-secondary ${authStyles.secondary}`}
      >
        Continue with Google
      </a>

      <p className={authStyles.footnote}>
        Already have an account?{" "}
        <Link href="/login" className="workspace-link">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
