import { useMemo } from "react";
import { buildStatsView } from "../utils/playerStatsUtils";

// Sizes and colours per screen. "compact" sits inside the admin player card,
// "dashboard" is the full-width viewer card, "projector" is the big screen.
const VARIANTS = {
  compact: {
    rows: 6,
    // Rows past this index only show on tall screens, so laptops never scroll
    visibleRows: 4,
    extraRow: "hidden [@media(min-height:1000px)]:flex",
    tagsAsLine: true,
    root: "space-y-2.5",
    title: "text-xs uppercase tracking-wider text-primary font-bold",
    tagLine: "text-xs text-textLight -mt-1.5",
    badge: "bg-secondary/25 text-primary px-2 py-0.5 rounded-full text-xs font-semibold",
    headlineGrid: "grid grid-cols-4 gap-2",
    headlineCell: "bg-lightBg border border-border rounded-lg py-1.5 [@media(min-height:1000px)]:py-2.5 text-center",
    headlineValue: "text-lg xl:text-xl [@media(min-height:1000px)]:text-2xl font-bold text-primary leading-tight tabular-nums",
    headlineLabel: "text-[11px] uppercase tracking-wide text-textLight",
    panelGrid: "grid grid-cols-2 gap-2",
    panel: "border border-border rounded-lg px-3 py-2",
    panelTitle: "text-xs uppercase tracking-wider font-bold mb-1",
    batTitle: "text-accent",
    bowlTitle: "text-emerald-700",
    row: "flex justify-between gap-2 text-[13px] leading-6 [@media(min-height:1000px)]:text-sm [@media(min-height:1000px)]:leading-8 border-b border-border/70 last:border-0",
    rowLabel: "text-textLight",
    rowValue: "font-semibold text-text tabular-nums",
    good: "text-emerald-600",
    footer: "text-xs text-textLight",
    empty: "text-sm text-textLight",
  },
  dashboard: {
    rows: 6,
    root: "bg-white rounded-lg shadow-lg p-4 sm:p-6 space-y-4",
    title: "text-lg sm:text-xl font-bold text-primary",
    tag: "bg-lightBg border border-border text-text px-2.5 py-1 rounded-full text-xs",
    badge: "bg-secondary text-primary px-2.5 py-1 rounded-full text-xs font-bold",
    headlineGrid: "grid grid-cols-2 sm:grid-cols-4 gap-3",
    headlineCell: "bg-gradient-to-br from-primary to-accent rounded-lg py-3 text-center",
    headlineValue: "text-2xl sm:text-3xl font-bold text-secondary leading-tight",
    headlineLabel: "text-xs uppercase tracking-wider text-white/80",
    panelGrid: "grid grid-cols-1 md:grid-cols-2 gap-4",
    panel: "border border-border rounded-lg p-4",
    panelTitle: "text-xs uppercase tracking-[0.18em] font-bold mb-2",
    batTitle: "text-accent",
    bowlTitle: "text-emerald-700",
    row: "flex justify-between gap-4 text-sm py-1 border-b border-border/60 last:border-0",
    rowLabel: "text-textLight",
    rowValue: "font-bold text-text",
    good: "text-emerald-600",
    footer: "text-sm text-textLight",
    empty: "text-sm text-textLight",
  },
  projector: {
    rows: 4,
    root: "w-full sm:w-[40rem] xl:w-[46rem] max-w-full space-y-4 text-left",
    title: "text-white/60 text-sm uppercase tracking-[0.2em]",
    tag: "bg-white/10 text-white/90 px-3 py-1 rounded-full text-sm sm:text-base",
    badge: "bg-secondary text-primary px-3 py-1 rounded-full text-sm sm:text-base font-bold",
    headlineGrid: "grid grid-cols-4 gap-3",
    headlineCell: "bg-white/10 border border-white/15 rounded-xl py-3 text-center",
    headlineValue: "text-3xl sm:text-4xl font-bold text-white leading-tight",
    headlineLabel: "text-xs sm:text-sm uppercase tracking-wider text-white/60",
    panelGrid: "grid grid-cols-1 sm:grid-cols-2 gap-4",
    panel: "bg-white/10 border border-white/20 rounded-2xl p-4 sm:p-5 backdrop-blur-sm",
    panelTitle: "text-sm uppercase tracking-[0.2em] font-bold mb-2",
    batTitle: "text-secondary",
    bowlTitle: "text-sky-300",
    row: "flex justify-between gap-5 text-lg sm:text-xl leading-9",
    rowLabel: "text-white/70",
    rowValue: "font-bold text-white",
    good: "text-emerald-300",
    footer: "text-base text-white/60",
    empty: "text-lg text-white/60",
  },
};

const StatPanel = ({ title, titleClass, rows, styles }) => (
  <div className={styles.panel}>
    <p className={`${styles.panelTitle} ${titleClass}`}>{title}</p>
    {rows.map((row, index) => (
      <p
        key={row.label}
        className={`${styles.row} ${
          styles.visibleRows && index >= styles.visibleRows ? styles.extraRow : ""
        }`}
      >
        <span className={styles.rowLabel}>{row.label}</span>
        <span
          className={`${styles.rowValue} ${row.tone === "good" ? styles.good : ""}`}
        >
          {row.value}
        </span>
      </p>
    ))}
  </div>
);

export const PlayerStatsCard = ({ stats, variant = "dashboard" }) => {
  const view = useMemo(() => buildStatsView(stats), [stats]);
  if (!view) return null;

  const styles = VARIANTS[variant] || VARIANTS.dashboard;
  const isCompact = variant === "compact";
  const tagChips = styles.tagsAsLine ? [] : view.tags;

  const panels = [
    {
      key: "bat",
      title: "Batting",
      titleClass: styles.batTitle,
      rows: view.batting.slice(0, styles.rows),
    },
    {
      key: "bowl",
      title: "Bowling",
      titleClass: styles.bowlTitle,
      rows: view.bowling.slice(0, styles.rows),
    },
  ];
  if (view.primary === "bowl") panels.reverse();

  const chips = (
    <div className="flex flex-wrap gap-1.5">
      {view.badges.map((badge) => (
        <span key={badge.key} className={styles.badge}>
          {badge.label}
        </span>
      ))}
      {tagChips.map((tag) => (
        <span key={tag} className={styles.tag}>
          {tag}
        </span>
      ))}
    </div>
  );

  return (
    <section className={`${styles.root} animate-fade-in-up`}>
      <p className={styles.title}>
        {isCompact ? "Career stats" : "CricHeroes career stats"}
      </p>

      {styles.tagsAsLine && view.tags.length > 0 && (
        <p className={styles.tagLine}>{view.tags.join(" · ")}</p>
      )}

      {(view.badges.length > 0 || tagChips.length > 0) && chips}

      {!view.hasData ? (
        <p className={styles.empty}>No matches recorded on CricHeroes yet.</p>
      ) : (
        <>
          <div className={styles.headlineGrid}>
            {view.headline.map((item) => (
              <div key={item.label} className={styles.headlineCell}>
                <p className={styles.headlineValue}>{item.value}</p>
                <p className={styles.headlineLabel}>{item.label}</p>
              </div>
            ))}
          </div>

          <div className={styles.panelGrid}>
            {panels.map((panel) => (
              <StatPanel key={panel.key} {...panel} styles={styles} />
            ))}
          </div>

          {view.fielding.length > 0 && (
            <p className={styles.footer}>
              Fielding:{" "}
              {view.fielding
                .map((item) => `${item.value} ${item.label.toLowerCase()}`)
                .join(" · ")}
            </p>
          )}
        </>
      )}
    </section>
  );
};

export default PlayerStatsCard;
