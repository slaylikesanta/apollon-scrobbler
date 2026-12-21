import { Link } from "@tanstack/react-router";
import { css } from "styled-system/css";
import type { Listen, TopItem } from "../../api/index.ts";
import { formatCount, formatHours } from "../../lib/format/index.ts";
import { m } from "../../paraglide/messages.js";
import {
  ArtworkGrid,
  Button,
  ObsessionCard,
  StreakCard,
  TopChart,
  TrackList,
} from "../../ui/apollon/index.ts";
import { Choices, chipClass, chipProps, Section, StatGrid } from "../../ui/blocks/index.ts";
import {
  artistHref,
  artistImage,
  artistLinks,
  coverUrl,
  playHref,
  trackHref,
} from "../apollon/links.ts";
import { ListenMenu } from "../apollon/ListenMenu.tsx";
import { DEFAULT_PERIOD, periodOptions } from "../explorer/index.ts";
import { useFavourites } from "../favourites/index.ts";
import type { HomeData } from "./load.ts";

/**
 * Home of a profile, straight to the point: what is playing and the last listens, then one period (one picker)
 * with its figures, top artists and top tracks; aside, the obsession, the streak and the way to the rest.
 */
export function Home({ userName, data }: { userName: string; data: HomeData }) {
  const fav = useFavourites();
  const root = `/u/${encodeURIComponent(userName)}`;
  // "C'est mon obsession": what is playing now, else the last listen.
  const candidate = data.nowPlaying ?? data.listens.listens[0] ?? null;
  const loved = (t: { artist: string; track?: string | null }) =>
    t.track ? fav.isLoved({ artist: t.artist, track: t.track }) : false;
  const s = data.summary;
  const explore = (
    <Link
      to="/u/$userName/explorer"
      params={{ userName }}
      search={{ periode: data.period === DEFAULT_PERIOD ? undefined : data.period }}
      className={more}
    >
      {m.home_explore()}
    </Link>
  );

  return (
    <div className={page}>
      <div className={mainCol}>
        <Section
          title={m.recent_listens()}
          aside={
            <a href={`${root}/historique`} className={more}>
              {m.home_history()}
            </a>
          }
        >
          <TrackList
            listens={data.listens.listens.filter((l) => !fav.isDeleted(l))}
            nowPlaying={data.nowPlaying}
            readOnly={!fav.owner}
            isLoved={loved}
            onToggleLove={(l: Listen) => void fav.toggleLove(l)}
            coverFor={(l: Listen) => coverUrl(l)}
            titleHref={(l: { artist: string; track: string; album?: string | null }) =>
              trackHref(userName, l)
            }
            artistLinks={(l: { artist: string }) => artistLinks(userName, l.artist)}
            playHref={(l: Listen) => playHref(l)}
            trailing={fav.owner ? (l: Listen) => <ListenMenu listen={l} /> : undefined}
          />
        </Section>

        <div className={css({ display: "flex", flexDirection: "column", gap: "20px" })}>
          <Choices label={m.explore_period()}>
            {periodOptions().map((p) => (
              <Link
                key={p.value}
                to="/u/$userName"
                params={{ userName }}
                search={{ periode: p.value === DEFAULT_PERIOD ? undefined : p.value }}
                {...chipProps(p.value === data.period)}
                resetScroll={false}
              >
                {p.label}
              </Link>
            ))}
          </Choices>
          <StatGrid
            stats={[
              { label: m.retro_listens(), value: formatCount(s.listenCount) },
              {
                label: m.ds_listening_time(),
                value: s.listeningTime.totalMs > 0 ? formatHours(s.listeningTime.totalMs) : "—",
              },
              { label: m.retro_artists(), value: formatCount(s.artistCount) },
              { label: m.retro_tracks(), value: formatCount(s.recordingCount) },
            ]}
          />
        </div>

        <Section title={m.top_artists()} aside={explore}>
          <ArtworkGrid
            entity="artists"
            items={data.artists.items.map((a) => ({
              name: a.artist,
              listenCount: a.listenCount,
              imageUrl: artistImage(a.artist),
              href: artistHref(userName, a.artist),
            }))}
          />
        </Section>

        <Section title={m.top_tracks()} aside={explore}>
          <TopChart
            entity="recordings"
            unit={m.ds_scrobbles_unit()}
            items={data.tracks.items}
            readOnly={!fav.owner}
            isLoved={loved}
            onToggleLove={(t: TopItem) =>
              void fav.toggleLove({ artist: t.artist, track: t.track ?? "", album: t.album })
            }
            coverFor={(i: TopItem) => coverUrl(i)}
            hrefFor={(i: { artist: string; track: string; album?: string | null }) =>
              trackHref(userName, i)
            }
            artistLinks={(i: { artist: string }) => artistLinks(userName, i.artist)}
          />
        </Section>
      </div>

      <aside className={sideCol}>
        {fav.owner || fav.obsession ? (
          <ObsessionCard
            obsession={fav.obsession}
            userName={fav.owner ? undefined : userName}
            coverUrl={fav.obsession ? coverUrl(fav.obsession) : undefined}
            onSet={fav.owner && candidate ? () => void fav.toggleObsession(candidate) : undefined}
            onClear={
              fav.owner && fav.obsession
                ? () => void fav.toggleObsession(fav.obsession as never)
                : undefined
            }
          />
        ) : null}
        {fav.owner && candidate && !fav.isObsession(candidate) && !fav.obsession ? (
          <Button variant="primary" onClick={() => void fav.toggleObsession(candidate)}>
            {m.ds_its_my_obsession()}
          </Button>
        ) : null}
        <StreakCard
          current={{
            days: data.streaks.current.days,
            since: data.streaks.current.since ?? undefined,
          }}
          longest={{
            days: data.streaks.longest?.days ?? 0,
            from: data.streaks.longest?.from,
            to: data.streaks.longest?.to,
          }}
          days={data.days}
        />
        <Link to="/u/$userName/retrospective" params={{ userName }} className={retroCard}>
          <span className={css({ fontSize: "12px", fontWeight: 700, opacity: 0.8 })}>
            {m.ds_nav_wrapped()}
          </span>
          <span className={css({ fontSize: "20px", fontWeight: 800 })}>
            {m.home_retro({ year: new Date().getUTCFullYear() })}
          </span>
        </Link>
        <nav
          aria-label={m.home_more()}
          className={css({ display: "flex", flexWrap: "wrap", gap: "6px" })}
        >
          {[
            { href: `${root}/coups-de-coeur`, label: m.ds_tab_loved_long() },
            { href: `${root}/obsessions`, label: m.ds_tab_obsessions() },
            { href: `${root}/lauriers`, label: m.ds_tab_laurels() },
          ].map((l) => (
            <a key={l.href} href={l.href} className={chipClass}>
              {l.label}
            </a>
          ))}
        </nav>
      </aside>
    </div>
  );
}

const page = css({
  maxWidth: "1120px",
  mx: "auto",
  px: { base: "16px", md: "24px" },
  pt: { base: "20px", md: "28px" },
  pb: "56px",
  display: "grid",
  gridTemplateColumns: { base: "minmax(0, 1fr)", lg: "minmax(0, 2fr) minmax(0, 1fr)" },
  gap: { base: "28px", lg: "40px" },
  alignItems: "start",
});
const mainCol = css({ display: "flex", flexDirection: "column", gap: "32px", minWidth: 0 });
const sideCol = css({ display: "flex", flexDirection: "column", gap: "16px", minWidth: 0 });
const more = css({ fontSize: "13px", color: "violet", fontWeight: 600, textDecoration: "none" });
const retroCard = css({
  display: "flex",
  flexDirection: "column",
  gap: "4px",
  p: "18px",
  borderRadius: "14px",
  bg: "yellow",
  color: "#0b0b0c",
  textDecoration: "none",
  _hover: { filter: "brightness(1.05)" },
});
