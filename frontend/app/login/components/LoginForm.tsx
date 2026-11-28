"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { googleLoginUrl, login } from "../../lib/auth";
import { loadPendingGateAction } from "../../lib/pendingGateAction";
import { AuthShell, authStyles } from "../../components/ui/AuthShell";

function subscribeNever() {
  return () => {};
}

function getSessionExpiredSnapshot(): boolean {
  return new URLSearchParams(window.location.search).get("sessionExpired") === "1";
}

function getSessionExpiredServerSnapshot(): boolean {
  return false;
}

/**
 * FSD section 8 (Login). Both "Forgot Password" (IG-195) and "Login with Google" (IG-196) now
 * link to real destinations - the Google link is a plain <a href>, not a click handler, since
 * GET /api/v1/auth/google/login must be a genuine full-page navigation to trigger its 302
 * challenge redirect to Google's own consent screen.
 */
export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Reads the URL's query string outside of an effect - the server has no window to read from
  // (getServerSnapshot always answers false) so the first client render matches the server's
  // HTML exactly, then this re-reads once hydration attaches real event listeners.
  const sessionExpired = useSyncExternalStore(
    subscribeNever,
    getSessionExpiredSnapshot,
    getSessionExpiredServerSnapshot,
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await login({ email, password, rememberMe });
      // IG-31 / FSD section 37: a pending Download PDF/Print request (IG-30's account gate) means
      // this login was triggered from the invoice editor - return there instead of the homepage so
      // the preserved invoice is what the visitor actually sees next.
      window.location.href = loadPendingGateAction() ? "/invoice/create" : "/";
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to sign in.");
      setSubmitting(false);
    }
  };

  return (
    <AuthShell kicker="Welcome back" title="Log in">
      {sessionExpired ? (
        <p role="alert" className="workspace-notice" data-kind="pending">
          Your session has expired. Please sign in again.
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="workspace-notice" data-kind="error">
          {error}
        </p>
      ) : null}

      <form onSubmit={handleSubmit} className={authStyles.form}>
        <div className="brand-field">
          <label htmlFor="login-email">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>

        <div className="brand-field">
          <label htmlFor="login-password">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Link href="/forgot-password" className={authStyles.forgot}>
            Forgot password?
          </Link>
        </div>

        <label className="flex min-h-8 items-center gap-2 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(event) => setRememberMe(event.target.checked)}
          />
          Remember me
        </label>

        <button
          type="submit"
          disabled={submitting}
          className={`workspace-button-primary ${authStyles.submit}`}
        >
          {submitting ? "Logging in…" : "Log in"}
        </button>
      </form>

      <div className={authStyles.divider}>or</div>

      <a
        href={googleLoginUrl()}
        className={`workspace-button-secondary ${authStyles.secondary}`}
      >
        Continue with Google
      </a>

      <p className={authStyles.footnote}>
        Don&apos;t have an account?{" "}
        <Link href="/signup" className="workspace-link">
          Sign up
        </Link>
      </p>
    </AuthShell>
  );
}
