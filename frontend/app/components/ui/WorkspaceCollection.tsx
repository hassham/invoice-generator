import Link from "next/link";
import { useId, type ReactNode } from "react";
import styles from "./WorkspaceCollection.module.css";

export type WorkspaceArea =
  | "invoice" | "customer" | "item" | "document" | "estimate" | "order" | "receipt"
  | "credit" | "recurring" | "reminder" | "report" | "business" | "template";
const shapes: Record<WorkspaceArea | "arrow" | "plus", string> = {
  invoice: "M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7 M9 16h5",
  document: "M8 3h8l4 4v11H8z M16 3v4h4 M8 7H4v14h11v-3 M11 12h6",
  estimate: "M6 3h12v18H6z M9 7h6 M9 11h2m3 0h1m-6 3h2m3 0h1m-6 3h2m3 0h1",
  order: "M3 7h11v9H3z M14 10h4l3 3v3h-7 M9 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm10 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 5 2 2 4-4",
  credit: "M6 3h9l4 4v14H6z M14 3v5h5 M9 14h7",
  recurring: "M4 11a7 7 0 0 1 12-5l3 3m0-5v5h-5 M20 13a7 7 0 0 1-12 5l-3-3m0 5v-5h5",
  reminder: "M6 17v-6a6 6 0 0 1 12 0v6l2 2H4l2-2Zm4 4h4 M12 3v2",
  report: "M4 4v16h16 M8 16v-4m5 4V8m5 8v-6",
  business: "M4 21V5l8-2v18 M12 9h8v12 M3 21h18 M7 8h2m-2 4h2m-2 4h2m7-3h1m-1 4h1",
  template: "M4 4h16v6H4z M4 14h7v6H4z M15 14h5v6h-5z",
  customer: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2Z",
  item: "m3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4M12 11v10m-4.5-16 9 4",
  arrow: "M4 12h15m-5-5 5 5-5 5",
  plus: "M12 5v14M5 12h14",
};

function Mark({ name }: { name: keyof typeof shapes }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={shapes[name]} /></svg>;
}

export function WorkspaceHeading({ area, eyebrow, title, description, actions, back }: {
  area: WorkspaceArea; eyebrow: string; title: string; description?: ReactNode; actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className={styles.hero} data-area={area}>
      <div className={styles.headingText}>
        {back ? <Link href={back.href} className={styles.back}>← {back.label}</Link> : null}
        <p className={styles.eyebrow}><span aria-hidden="true" />{eyebrow}</p>
        <h1>{title}</h1>
        {description ? <div className={styles.description}>{description}</div> : null}
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
  );
}

export function WorkspaceCreateLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className={"workspace-button-primary " + styles.primary}><Mark name="plus" />{children}</Link>;
}

export function WorkspaceRowLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className={styles.rowAction}>{children}<Mark name="arrow" /></Link>;
}

export function WorkspaceRowButton({ children, danger = false, ...props }: Omit<React.ComponentPropsWithoutRef<"button">, "className"> & { danger?: boolean }) {
  return <button type="button" {...props} className={styles.rowAction} data-danger={danger}>{children}</button>;
}

export function WorkspaceRecordName({ area, children }: { area: WorkspaceArea; children: ReactNode }) {
  return <span className={styles.record} data-area={area}><span className={styles.recordMark}><Mark name={area} /></span><span>{children}</span></span>;
}

/** A titled paper panel for grouped content that is not a table. Same header anatomy as a collection. */
export function WorkspacePanel({ area, title, note, actions, children }: {
  area: WorkspaceArea; title: string; note?: ReactNode; actions?: ReactNode; children: ReactNode;
}) {
  const id = useId();
  return (
    <section className={styles.collection} data-area={area} aria-labelledby={id}>
      <div className={styles.panelHeader} data-divided="true">
        <span className={styles.recordMark}><Mark name={area} /></span>
        <div className={styles.panelTitle}><h2 id={id}>{title}</h2>{note ? <p>{note}</p> : null}</div>
        {actions ? <div className={styles.actions}>{actions}</div> : null}
      </div>
      <div className={styles.panelBody}>{children}</div>
    </section>
  );
}

export type MetricTone = "lavender" | "mint" | "yellow" | "pink" | "peach" | "paper";

/** Pastel summary tiles with large monospace figures, matching the dashboard. */
export function WorkspaceMetrics({ label, metrics }: {
  label: string; metrics: { label: string; value: ReactNode; tone: MetricTone }[];
}) {
  return (
    <dl className={styles.metrics} aria-label={label}>
      {metrics.map((metric) => (
        <div key={metric.label} data-tone={metric.tone}>
          <dt>{metric.label}</dt>
          <dd className={styles.metricValue}>{metric.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function WorkspaceState({ area, kind, children, action }: { area: WorkspaceArea; kind: "loading" | "empty" | "error"; children: ReactNode; action?: ReactNode }) {
  return <div className={styles.state} data-area={area} data-kind={kind}>
    <span className={styles.recordMark}><Mark name={area} /></span>
    <div role={kind === "error" ? "alert" : kind === "loading" ? "status" : undefined}>{children}</div>
    {action ? <div className={styles.stateAction}>{action}</div> : null}
  </div>;
}

type Column<Row> = { key: string; label: string; render: (row: Row) => ReactNode; align?: "end"; wide?: boolean };
export function WorkspaceCollection<Row>({ area, title, caption, note, columns, rows, rowKey, footer }: {
  area: WorkspaceArea; title: string; caption: string; note?: string; columns: Column<Row>[];
  rows: Row[]; rowKey: (row: Row) => string; footer?: ReactNode;
}) {
  const id = useId();
  return (
    <section className={styles.collection} data-area={area} aria-labelledby={id}>
      <div className={styles.panelHeader}>
        <span className={styles.recordMark}><Mark name={area} /></span>
        <div><h2 id={id}>{title}</h2>{note ? <p>{note}</p> : null}</div>
      </div>
      {/* Explicit roles preserve the table structure when CSS stacks its rows on phones. */}
      <table role="table" className={styles.table}>
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup">
          <tr role="row">{columns.map((c) => <th id={id + "-" + c.key} key={c.key} role="columnheader" scope="col" data-align={c.align}>{c.label}</th>)}</tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => <tr key={rowKey(row)} role="row">{columns.map((c) => (
            <td key={c.key} role="cell" headers={id + "-" + c.key} data-align={c.align} data-wide={c.wide || undefined}>
              <span className={styles.mobileLabel} aria-hidden="true">{c.label}</span>
              {c.render(row)}
            </td>
          ))}</tr>)}
        </tbody>
      </table>
      {footer ? <div className={styles.footer}>{footer}</div> : null}
    </section>
  );
}
