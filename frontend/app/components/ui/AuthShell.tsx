import type { ReactNode } from "react";
import { t } from "../../lib/messages";
import { Doodle, type DoodleName } from "./Doodle";
import styles from "./AuthShell.module.css";

/**
 * Shared frame for sign-in, sign-up, password and invitation screens: a paper card holding the task,
 * beside a pastel brand panel that is hidden on narrow screens so the form always comes first.
 */
export function AuthShell({ kicker, title, intro, art = "welcome", tone = "lavender", children }: {
  kicker: string; title: string; intro?: ReactNode; art?: DoodleName; tone?: "lavender" | "mint" | "yellow"; children?: ReactNode;
}) {
  return (
    <div className={styles.shell}>
      <section className={styles.card} data-tone={tone}>
        <p className={styles.kicker}><span aria-hidden="true" />{kicker}</p>
        <h1 className={styles.title}>{title}</h1>
        {intro ? <div className={styles.intro}>{intro}</div> : null}
        {children}
      </section>
      <div className={styles.art} data-tone={tone} aria-hidden="true">
        <Doodle name={art} className={styles.doodle} />
        <p className={styles.tagline}>{t("brand.taglineFirst")}<br />{t("brand.taglineSecond")}</p>
        <p className={styles.promise}>{t("brand.promise")}</p>
      </div>
    </div>
  );
}

export { styles as authStyles };
