import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { css } from "styled-system/css";
import type { Wrapped } from "../../api/index.ts";
import {
  formatCount,
  formatDayMonth,
  formatDayStringWithYear,
  formatDuration,
} from "../../lib/format/index.ts";
import { m } from "../../paraglide/messages.js";
import { WrappedHero } from "../../ui/apollon/index.ts";
import {
  Choices,
  chipProps,
  Empty,
  RankedRows,
  Screen,
  Section,
  StatGrid,
} from "../../ui/blocks/index.ts";
import { Bars } from "../../ui/charts/index.ts";
import { Cover } from "../../ui/cover/index.ts";
import { albumHref, artistHref, trackHref } from "../apollon/links.ts";
import {
  keyStats,
  monthLabel,
  monthShort,
  peakMonths,
  timeLabel,
  weekdayNames,
  yearChoices,
} from "./model.ts";

/**
 * The year in review: the gold opening, then the year in figures (against the year before), month by month,
 * the tops with listening time, discoveries, the listening rhythm and the records. Each name leads to the
 * explorer or to its page.
 */
export function Retrospective({ userName, wrapped: w }: { userName: string; wrapped: Wrapped }) {
  const thisYear = new Date().getUTCFullYear();
  const years = yearChoices(w.firstYear, thisYear);
  const plays = (n: number) => m.count_listens({ count: formatCount(n) });
  const both = (n: number, ms: number) => (ms > 0 ? `${plays(n)} · ${timeLabel(ms)}` : plays(n));
  const peaks = peakMonths(w);

  return (
    <>
      <WrappedHero
        userName={userName}
        data={{
          ...w,
          busiestDay: w.busiestDay ?? undefined,
          favouriteHour: w.favouriteHour ?? undefined,
        }}
      />
      <Screen
        title={m.ds_year_in_review({ year: w.year })}
        lead={
          w.listenCount > 0 && peaks.length ? m.retro_lead({ months: peaks.join(", ") }) : undefined
        }
        aside={
          years.length > 1 ? (
            <Choices label={m.retro_year()}>
              {years.map((y) => (
                <Link
                  key={y}
                  to="/u/$userName/retrospective"
                  params={{ userName }}
                  search={{ annee: y === thisYear ? undefined : y }}
                  {...chipProps(y === w.year)}
                  resetScroll={false}
                >
                  {y}
                </Link>
              ))}
            </Choices>
          ) : undefined
        }
      >
        {w.listenCount === 0 ? (
          <Empty>{m.wrapped_empty()}</Empty>
        ) : (
          <>
            <Section title={m.retro_figures()}>
              <StatGrid stats={keyStats(w)} />
            </Section>

            <Section title={m.retro_months()}>
              <Bars
                height={140}
                gap={6}
                label={m.retro_months()}
                bars={w.months.map((x) => ({
                  value: x.listenCount,
                  label: `${monthLabel(x.month)} : ${plays(x.listenCount)}`,
                }))}
              />
              <ol className={monthGrid}>
                {w.months.map((x) => (
                  <li key={x.month} className={monthCell}>
                    <span className={css({ fontWeight: 700, fontSize: "13px" })}>
                      {monthShort(x.month)}
                    </span>
                    <span className={css({ fontSize: "12px", color: "muted" })}>
                      {formatCount(x.listenCount)}
                    </span>
                    {x.topArtist ? (
                      <a
                        href={artistHref(userName, x.topArtist.artist)}
                        className={css({
                          fontSize: "12px",
                          color: "ink",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        })}
                      >
                        {x.topArtist.artist}
                      </a>
                    ) : null}
                  </li>
                ))}
              </ol>
            </Section>

            <div className={threeCols}>
              <Section title={m.retro_top_artists()}>
                <RankedRows
                  rows={w.topArtists.map((a) => ({
                    key: a.artist,
                    value: a.listenCount,
                    valueLabel: both(a.listenCount, a.listeningTimeMs),
                    cover: <Cover round size={36} lookup={{ kind: "artist", artist: a.artist }} />,
                    title: <a href={artistHref(userName, a.artist)}>{a.artist}</a>,
                  }))}
                />
              </Section>
              <Section title={m.retro_top_albums()}>
                <RankedRows
                  rows={w.topAlbums.map((a) => ({
                    key: `${a.artist}\u0000${a.album}`,
                    value: a.listenCount,
                    valueLabel: both(a.listenCount, a.listeningTimeMs),
                    cover: (
                      <Cover
                        size={36}
                        lookup={{ kind: "album", artist: a.artist, album: a.album }}
                      />
                    ),
                    title: <a href={albumHref(userName, a.artist, a.album)}>{a.album}</a>,
                    sub: a.artist,
                  }))}
                />
              </Section>
              <Section title={m.retro_top_tracks()}>
                <RankedRows
                  rows={w.topTracks.map((t) => ({
                    key: `${t.artist}\u0000${t.track}`,
                    value: t.listenCount,
                    valueLabel: both(t.listenCount, t.listeningTimeMs),
                    title: <a href={trackHref(userName, t)}>{t.track}</a>,
                    sub: t.artist,
                  }))}
                />
              </Section>
            </div>

            <div className={twoCols}>
              <Section title={m.retro_new_artists()} aside={<Big>{formatCount(w.newArtists)}</Big>}>
                {w.topDiscoveries.length ? (
                  <RankedRows
                    rows={w.topDiscoveries.map((d) => ({
                      key: d.artistName,
                      value: d.listenCount,
                      valueLabel: plays(d.listenCount),
                      title: <a href={artistHref(userName, d.artistName)}>{d.artistName}</a>,
                      sub: m.retro_first_heard({ date: formatDayMonth(d.firstListenedAt) }),
                    }))}
                  />
                ) : (
                  <Empty>{m.retro_no_discovery()}</Empty>
                )}
              </Section>
              <Section title={m.retro_new_tracks()} aside={<Big>{formatCount(w.newTracks)}</Big>}>
                {w.topNewTracks.length ? (
                  <RankedRows
                    rows={w.topNewTracks.map((d) => ({
                      key: `${d.artistName}\u0000${d.trackName}`,
                      value: d.listenCount,
                      valueLabel: plays(d.listenCount),
                      title: (
                        <a
                          href={trackHref(userName, {
                            artist: d.artistName,
                            track: d.trackName ?? "",
                            album: d.releaseName,
                          })}
                        >
                          {d.trackName}
                        </a>
                      ),
                      sub: d.artistName,
                    }))}
                  />
                ) : (
                  <Empty>{m.retro_no_discovery()}</Empty>
                )}
              </Section>
            </div>

            <div className={twoCols}>
              <Section title={m.retro_by_hour()}>
                <Bars
                  height={110}
                  gap={2}
                  label={m.retro_by_hour()}
                  bars={w.hours.map((n, h) => ({
                    value: n,
                    label: `${h} h : ${plays(n)}`,
                    color: h === w.favouriteHour?.hour ? "var(--gold-500)" : "var(--line-strong)",
                  }))}
                />
                <Axis labels={["0 h", "6 h", "12 h", "18 h", "23 h"]} />
              </Section>
              <Section title={m.retro_by_weekday()}>
                <Bars
                  height={110}
                  gap={8}
                  label={m.retro_by_weekday()}
                  bars={w.weekdays.map((n, d) => ({
                    value: n,
                    label: `${weekdayNames()[d]} : ${plays(n)}`,
                  }))}
                />
                <Axis labels={weekdayNames()} />
              </Section>
            </div>

            <Section title={m.retro_records()}>
              <dl className={factGrid}>
                {w.busiestDay ? (
                  <Fact label={m.moment_busiest_day()}>
                    {formatDayStringWithYear(w.busiestDay.date)} · {plays(w.busiestDay.listenCount)}
                  </Fact>
                ) : null}
                {w.busiestMonth ? (
                  <Fact label={m.moment_busiest_month()}>
                    {monthLabel(w.busiestMonth.month)} · {plays(w.busiestMonth.listenCount)}
                  </Fact>
                ) : null}
                {w.favouriteHour ? (
                  <Fact label={m.moment_favourite_hour()}>
                    {m.moment_hour_detail({
                      count: formatCount(w.favouriteHour.listenCount),
                      from: w.favouriteHour.hour,
                      to: (w.favouriteHour.hour + 1) % 24,
                    })}
                  </Fact>
                ) : null}
                {w.longestStreak ? (
                  <Fact label={m.moment_longest_streak()}>
                    {m.retro_streak({
                      days: formatCount(w.longestStreak.days),
                      from: formatDayStringWithYear(w.longestStreak.from),
                      to: formatDayStringWithYear(w.longestStreak.to),
                    })}
                  </Fact>
                ) : null}
                {w.longestSession ? (
                  <Fact label={m.moment_longest_session()}>
                    {plays(w.longestSession.listenCount)} ·{" "}
                    {formatDuration(w.longestSession.endedAt - w.longestSession.startedAt)} ·{" "}
                    {formatDayMonth(w.longestSession.startedAt)}
                  </Fact>
                ) : null}
                <Fact label={m.retro_sessions()}>{formatCount(w.sessionCount)}</Fact>
              </dl>
            </Section>

            {w.previousYear ? (
              <Section title={m.retro_compare({ year: w.previousYear.year })}>
                <StatGrid
                  stats={[
                    {
                      label: m.retro_listens(),
                      value: `${formatCount(w.listenCount)} / ${formatCount(w.previousYear.listenCount)}`,
                      change: w.previousYear.listenChange,
                    },
                    {
                      label: m.ds_listening_time(),
                      value: `${timeLabel(w.listeningTimeMs)} / ${timeLabel(w.previousYear.listeningTimeMs)}`,
                      change: w.previousYear.timeChange,
                    },
                    {
                      label: m.retro_artists(),
                      value: `${formatCount(w.artistCount)} / ${formatCount(w.previousYear.artistCount)}`,
                      change: w.previousYear.artistChange,
                    },
                    {
                      label: m.retro_tracks(),
                      value: `${formatCount(w.recordingCount)} / ${formatCount(w.previousYear.recordingCount)}`,
                    },
                  ]}
                />
              </Section>
            ) : null}

            <p className={css({ m: 0, fontSize: "14px" })}>
              <Link
                to="/u/$userName/explorer"
                params={{ userName }}
                search={{ periode: w.year === thisYear ? "this_year" : "all_time" }}
                className={css({ color: "violet", fontWeight: 600 })}
              >
                {m.retro_explore()}
              </Link>
            </p>
          </>
        )}
      </Screen>
    </>
  );
}

const threeCols = css({
  display: "grid",
  gridTemplateColumns: { base: "minmax(0, 1fr)", lg: "repeat(3, minmax(0, 1fr))" },
  gap: { base: "24px", lg: "28px" },
});
const twoCols = css({
  display: "grid",
  gridTemplateColumns: { base: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" },
  gap: { base: "24px", md: "28px" },
});
const monthGrid = css({
  listStyle: "none",
  m: 0,
  p: 0,
  display: "grid",
  gridTemplateColumns: { base: "repeat(3, minmax(0, 1fr))", md: "repeat(6, minmax(0, 1fr))" },
  gap: "8px",
});
const monthCell = css({
  display: "flex",
  flexDirection: "column",
  gap: "2px",
  p: "10px",
  borderRadius: "10px",
  bg: "panel",
  minWidth: 0,
});
const factGrid = css({
  m: 0,
  display: "grid",
  gridTemplateColumns: { base: "minmax(0, 1fr)", md: "repeat(3, minmax(0, 1fr))" },
  gap: "12px",
});

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={css({ p: "14px", borderRadius: "12px", bg: "panel" })}>
      <dt className={css({ fontSize: "12px", color: "muted", fontWeight: 600, mb: "4px" })}>
        {label}
      </dt>
      <dd className={css({ m: 0, fontSize: "14px", fontWeight: 600 })}>{children}</dd>
    </div>
  );
}

function Big({ children }: { children: ReactNode }) {
  return <span className={css({ fontSize: "22px", fontWeight: 800 })}>{children}</span>;
}

function Axis({ labels }: { labels: string[] }) {
  return (
    <div
      aria-hidden="true"
      className={css({
        display: "flex",
        justifyContent: "space-between",
        fontSize: "11px",
        color: "muted",
      })}
    >
      {labels.map((l) => (
        <span key={l}>{l}</span>
      ))}
    </div>
  );
}
