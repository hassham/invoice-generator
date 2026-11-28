"use client";

import Link from "next/link";
import { Doodle } from "./components/ui/Doodle";
import { PublicDocumentShell } from "./components/ui/PublicDocumentShell";
import styles from "./components/ui/PublicDocument.module.css";

/**
 * Branded replacement for the framework's default error screen. Like the 404 page it makes no data
 * calls, so it still renders when the rest of the app is unavailable. The error itself is not shown:
 * it can carry details that don't belong on screen.
 */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <PublicDocumentShell>
      <section className={styles.state}>
        <Doodle name="lost" className={styles.doodle} />
        <h1>Something went wrong</h1>
        <p role="alert">This page couldn&apos;t be shown. Try again, or head back to the home page.</p>
        <div className={styles.actions}>
          <button type="button" onClick={reset} className="workspace-button-primary">Try again</button>
          <Link href="/" className="workspace-button-secondary">Go to the home page</Link>
        </div>
      </section>
    </PublicDocumentShell>
  );
}
