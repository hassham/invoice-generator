import Link from "next/link";
import { AuthShell, authStyles } from "../../components/ui/AuthShell";

/**
 * Where logging out lands. There is no "close tab" button: browsers only let a script close a tab
 * that a script opened, so it would usually do nothing.
 */
export function LoggedOutPanel() {
  return (
    <AuthShell kicker="Signed out" title="You&rsquo;re logged out" tone="mint"
      intro={<p>Logout completed successfully. Sign in again whenever you need your invoices.</p>}>
      <div className={authStyles.actions}>
        <Link href="/login" className="workspace-button-primary">Sign in again</Link>
        <Link href="/" className="workspace-button-secondary">Go to home page</Link>
      </div>
      <p className={authStyles.footnote}>All done? You can close this browser tab.</p>
    </AuthShell>
  );
}
