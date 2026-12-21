/**
 * The few building blocks of the simplified screens (home, explorer, retrospective): a period picker, big
 * numbers, ranked rows with a share bar, and a titled section. Presentation only: data comes in as props,
 * links come in as rendered elements (the features own the routes).
 */
import type { ReactNode } from "react";
import { css, cx } from "styled-system/css";
import { barWidth, formatChange } from "../../lib/format/index.ts";

/** A titled block of a page; `aside` sits at the right of the title (a link, a picker). */
export function Section({
  title,
  aside,
  children,
  className,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cx(css({ display: "flex", flexDirection: "column", gap: "14px" }), className)}
    >
      <header
        className={css({
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
        })}
      >
        <h2 className={css({ m: 0, fontSize: "18px", fontWeight: 700, letterSpacing: "-0.01em" })}>
          {title}
        </h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

const chip = css({
  display: "inline-flex",
  alignItems: "center",
  height: "32px",
  px: "14px",
  borderRadius: "999px",
  fontSize: "13px",
  fontWeight: 600,
  whiteSpace: "nowrap",
  textDecoration: "none",
  color: "muted",
  bg: "chip",
  border: "1px solid transparent",
  _hover: { color: "ink" },
  // The router marks links to the current page itself; the caller marks the chosen option.
  "&[data-selected=true]": { color: "onInk", bg: "ink" },
});

/** One choice among a few (periods, years): each option is a link rendered by the caller with `chipClass`
 * and `data-selected` on the chosen one. */
export function Choices({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav
      aria-label={label}
      className={css({
        display: "flex",
        gap: "6px",
        overflowX: "auto",
        maxWidth: "100%",
        pb: "2px",
        scrollbarWidth: "none",
      })}
    >
      {children}
    </nav>
  );
}
export const chipClass = chip;

/**
 * Props of one choice. The chosen one's text colour is inline: the design system's unlayered link colours
 * (components.css) win over Panda's layered utilities.
 */
export const chipProps = (selected: boolean) => ({
  className: chip,
  "data-selected": selected ? "true" : undefined,
  style: selected ? { color: "var(--bg)" } : undefined,
});

export interface Stat {
  label: string;
  value: string;
  /** Percent change against a previous period, shown as a coloured badge. */
  change?: number | null;
  hint?: string;
}

/** Big numbers in a grid (2 columns on phones, up to 4 on wide screens). */
export function StatGrid({ stats }: { stats: Stat[] }) {
  return (
    <dl
      className={css({
        m: 0,
        display: "grid",
        gridTemplateColumns: { base: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
        gap: "1px",
        bg: "rule",
        border: "1px solid token(colors.rule)",
        borderRadius: "14px",
        overflow: "hidden",
      })}
    >
      {stats.map((s) => (
        <div
          key={s.label}
          className={css({
            bg: "page",
            p: "16px",
            display: "flex",
            flexDirection: "column",
            gap: "4px",
          })}
        >
          <dt className={css({ fontSize: "12px", color: "muted", fontWeight: 600 })}>{s.label}</dt>
          <dd
            className={css({
              m: 0,
              fontSize: { base: "22px", md: "26px" },
              fontWeight: 700,
              letterSpacing: "-0.02em",
              fontVariantNumeric: "tabular-nums",
            })}
          >
            {s.value}
          </dd>
          {s.change !== undefined && s.change !== null ? (
            <span
              className={css({
                fontSize: "12px",
                fontWeight: 600,
                color: s.change >= 0 ? "up" : "danger",
              })}
            >
              {formatChange(s.change)}
              {s.hint ? <span className={css({ color: "muted" })}> {s.hint}</span> : null}
            </span>
          ) : s.hint ? (
            <span className={css({ fontSize: "12px", color: "muted" })}>{s.hint}</span>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

export interface Ranked {
  key: string;
  /** The title, usually a link. */
  title: ReactNode;
  sub?: ReactNode;
  value: number;
  /** Shown at the right instead of the raw value ("42 écoutes · 2 h"). */
  valueLabel: string;
  cover?: ReactNode;
  selected?: boolean;
}

/** A ranked list: rank, optional cover, title and subtitle, the figure, and a bar sized against the first row. */
export function RankedRows({ rows, start = 1 }: { rows: Ranked[]; start?: number }) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  return (
    <ol
      className={css({ listStyle: "none", m: 0, p: 0, display: "flex", flexDirection: "column" })}
    >
      {rows.map((r, i) => (
        <li
          key={r.key}
          aria-current={r.selected ? "true" : undefined}
          className={css({
            position: "relative",
            display: "grid",
            gridTemplateColumns: "28px auto minmax(0, 1fr) auto",
            alignItems: "center",
            gap: "10px",
            py: "8px",
            px: "8px",
            borderRadius: "10px",
            "&[aria-current=true]": { bg: "violetSoft" },
          })}
        >
          <span
            className={css({
              fontSize: "12px",
              color: "muted",
              fontVariantNumeric: "tabular-nums",
              textAlign: "right",
            })}
          >
            {start + i}
          </span>
          <span className={css({ display: "flex" })}>{r.cover}</span>
          <span
            className={css({ minWidth: 0, display: "flex", flexDirection: "column", gap: "4px" })}
          >
            <span
              className={css({
                fontSize: "14px",
                fontWeight: 600,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                "& a": { color: "inherit", textDecoration: "none" },
                "& a:hover": { textDecoration: "underline" },
              })}
            >
              {r.title}
            </span>
            {r.sub ? (
              <span
                className={css({
                  fontSize: "12px",
                  color: "muted",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  "& a": { color: "inherit" },
                })}
              >
                {r.sub}
              </span>
            ) : null}
            <span
              aria-hidden="true"
              className={css({
                height: "3px",
                borderRadius: "2px",
                bg: "rule",
                overflow: "hidden",
              })}
            >
              <span
                className={css({ display: "block", height: "100%", bg: "yellow" })}
                style={{ width: barWidth(r.value, max) }}
              />
            </span>
          </span>
          <span
            className={css({
              fontSize: "12px",
              color: "muted",
              textAlign: "right",
              whiteSpace: "nowrap",
              fontVariantNumeric: "tabular-nums",
            })}
          >
            {r.valueLabel}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** A quiet sentence for empty states. */
export function Empty({ children }: { children: ReactNode }) {
  return <p className={css({ m: 0, color: "muted", fontSize: "14px" })}>{children}</p>;
}

/** Page frame of the simplified screens: a title, an optional line under it, then the sections. */
export function Screen({
  title,
  lead,
  aside,
  children,
}: {
  title: string;
  lead?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className={css({
        maxWidth: "1120px",
        mx: "auto",
        px: { base: "16px", md: "24px" },
        pt: { base: "20px", md: "32px" },
        pb: "56px",
        display: "flex",
        flexDirection: "column",
        gap: { base: "24px", md: "32px" },
      })}
    >
      <header className={css({ display: "flex", flexDirection: "column", gap: "12px" })}>
        <h1
          className={css({
            m: 0,
            fontSize: { base: "26px", md: "34px" },
            fontWeight: 800,
            letterSpacing: "-0.02em",
          })}
        >
          {title}
        </h1>
        {lead ? <p className={css({ m: 0, color: "muted", fontSize: "14px" })}>{lead}</p> : null}
        {aside}
      </header>
      {children}
    </div>
  );
}

/** Two columns on wide screens, one on phones. */
export function Split({ children }: { children: ReactNode }) {
  return (
    <div
      className={css({
        display: "grid",
        gridTemplateColumns: { base: "minmax(0, 1fr)", lg: "repeat(2, minmax(0, 1fr))" },
        gap: { base: "24px", lg: "32px" },
      })}
    >
      {children}
    </div>
  );
}
