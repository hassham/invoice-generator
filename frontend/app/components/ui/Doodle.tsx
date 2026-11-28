/**
 * Reusable Bevorly doodles (docs/BRANDINGGUIDELINES.md section 15): thick ink outlines, rounded
 * strokes, flat pastel fills and a lime accent. Decorative only, so always hidden from assistive tech.
 */
export type DoodleName = "invoice" | "welcome" | "lost" | "business";

export function Doodle({ name, className }: { name: DoodleName; className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" className={className} viewBox="0 0 164 140" fill="none"
      stroke="var(--color-ink)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      {name === "invoice" ? (
        <>
          <path d="M43 24h59v94H43z" fill="var(--color-lavender)" />
          <path d="M54 14h49l17 17v83H54z" fill="var(--color-paper)" />
          <path d="M103 14v17h17M66 41h25M66 53h42M66 65h37M66 77h22" />
          <circle cx="119" cy="97" r="22" fill="var(--color-accent)" />
          <path d="m109 97 7 7 13-15M29 43v17m-8-8h16m99-20v14m-7-7h14" />
        </>
      ) : null}
      {name === "welcome" ? (
        <>
          <rect x="24" y="34" width="96" height="76" rx="10" fill="var(--color-mint)" />
          <path d="M44 20h56a6 6 0 0 1 6 6v54H38V26a6 6 0 0 1 6-6Z" fill="var(--color-paper)" />
          <path d="M52 36h26M52 48h40M52 60h32" />
          <path d="M24 56l48 32 48-32v48a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6Z" fill="var(--color-yellow)" />
          <circle cx="128" cy="40" r="18" fill="var(--color-accent)" />
          <path d="m120 40 6 6 11-12M16 24v14m-7-7h14m118 54v12m-6-6h12" />
        </>
      ) : null}
      {name === "lost" ? (
        <>
          <path d="M34 22h54l20 20v80H34z" fill="var(--color-paper)" />
          <path d="M88 22v20h20M50 58h28M50 72h20" />
          <circle cx="100" cy="86" r="26" fill="var(--color-pink)" />
          <path d="m119 105 22 22M92 79a8 8 0 1 1 11 8c-2 1-3 3-3 5m0 8v.5M18 62v14m-7-7h14m109-49v12m-6-6h12" />
        </>
      ) : null}
      {name === "business" ? (
        <>
          <path d="M34 50h96v70H34z" fill="var(--color-paper)" />
          <path d="M28 30h108l8 22c0 14-24 14-24 0 0 14-24 14-24 0 0 14-28 14-28 0 0 14-24 14-24 0 0 14-24 14-24 0Z" fill="var(--color-lavender)" />
          <path d="M50 120V82h26v38M92 82h24v20H92z" fill="var(--color-mint)" />
          <circle cx="132" cy="108" r="17" fill="var(--color-accent)" />
          <path d="M132 100v16m-8-8h16M18 76v12m-6-6h12M20 128h124" />
        </>
      ) : null}
    </svg>
  );
}
