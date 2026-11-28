import Link from "next/link";
import { PublicDocumentShell } from "./components/ui/PublicDocumentShell";
import styles from "./components/ui/PublicDocument.module.css";
import { Doodle } from "./components/ui/Doodle";

export const metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

/**
 * IG-331: shown for any URL the app doesn't serve. Kept free of app chrome and data calls so it
 * renders even when the rest of the app is unavailable.
 */
export default function NotFound() {
  return (
    <PublicDocumentShell>
      <section className={styles.state}>
        <Doodle name="lost" className={styles.doodle} />
        <p className="font-mono text-sm font-bold uppercase tracking-widest text-muted">404</p>
        <h1>Page not found</h1>
        <p className="text-muted">The page you were looking for doesn&apos;t exist or has moved.</p>
        <div className={styles.actions}>
          <Link href="/" className="workspace-button-primary">Go to the home page</Link>
        </div>
      </section>
    </PublicDocumentShell>
  );
}
