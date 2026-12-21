import { Link } from "@tanstack/react-router";
import { css } from "styled-system/css";
import { formatCount } from "../../lib/format/index.ts";
import { rangeLabel } from "../../lib/ranges.ts";
import { m } from "../../paraglide/messages.js";
import { Choices, chipProps, Empty, RankedRows, Screen, Section } from "../../ui/blocks/index.ts";
import { Cover } from "../../ui/cover/index.ts";
import { albumHref, artistHref, trackHref } from "../apollon/links.ts";
import type { ExplorerData } from "./load.ts";
import { explorerStep, type ExplorerSearch, periodOptions } from "./model.ts";

const plays = (n: number) => m.count_listens({ count: formatCount(n) });

/**
 * Explorer: one period, then a drill-down from the artists of that period to an artist's albums and tracks,
 * and to an album's tracks. Three columns on wide screens; on phones the deepest step comes first.
 */
export function Explorer({
  userName,
  search,
  data,
}: {
  userName: string;
  search: ExplorerSearch;
  data: ExplorerData;
}) {
  const to = "/u/$userName/explorer" as const;
  const params = { userName };
  const step = (next: Parameters<typeof explorerStep>[1]) => explorerStep(search, next);
  const { artist, album } = data;

  const artists = (
    <Section title={m.explore_artists()} aside={<Count n={data.artists.total} />}>
      {data.artists.items.length === 0 ? (
        <Empty>{m.explore_empty({ period: rangeLabel(data.range).toLowerCase() })}</Empty>
      ) : (
        <RankedRows
          rows={data.artists.items.map((a) => ({
            key: a.artist,
            selected: a.artist === search.artiste,
            value: a.listenCount,
            valueLabel: formatCount(a.listenCount),
            cover: <Cover round size={36} lookup={{ kind: "artist", artist: a.artist }} />,
            title: (
              <Link
                to={to}
                params={params}
                search={step({ artiste: a.artist })}
                resetScroll={false}
              >
                {a.artist}
              </Link>
            ),
          }))}
        />
      )}
    </Section>
  );

  const albums = search.artiste ? (
    <Section
      title={search.artiste}
      aside={
        <span className={css({ display: "flex", gap: "12px", fontSize: "13px" })}>
          <Link
            to={to}
            params={params}
            search={step({ artiste: null })}
            className={css({ color: "muted", display: { lg: "none" } })}
          >
            {m.explore_back()}
          </Link>
          <a href={artistHref(userName, search.artiste)} className={css({ color: "violet" })}>
            {m.explore_artist_page()}
          </a>
        </span>
      }
    >
      {!artist ? (
        <Empty>{m.explore_nothing_here()}</Empty>
      ) : (
        <>
          <p className={css({ m: 0, fontSize: "13px", color: "muted" })}>
            {m.explore_artist_lead({
              listens: formatCount(artist.listenCount),
              albums: formatCount(artist.albumCount),
              tracks: formatCount(artist.trackCount),
            })}
          </p>
          <h3 className={subTitle}>{m.explore_albums()}</h3>
          {artist.albums.length === 0 ? (
            <Empty>{m.explore_no_album()}</Empty>
          ) : (
            <RankedRows
              rows={artist.albums.map((a) => ({
                key: a.album,
                selected: a.album === search.album,
                value: a.listenCount,
                valueLabel: formatCount(a.listenCount),
                cover: (
                  <Cover
                    size={36}
                    mbid={a.releaseMbid}
                    lookup={{ kind: "album", artist: artist.artist, album: a.album }}
                  />
                ),
                title: (
                  <Link
                    to={to}
                    params={params}
                    search={step({ album: a.album })}
                    resetScroll={false}
                  >
                    {a.album}
                  </Link>
                ),
                sub: m.explore_album_tracks({ count: formatCount(a.trackCount) }),
              }))}
            />
          )}
        </>
      )}
    </Section>
  ) : (
    <Hint>{m.explore_pick_artist()}</Hint>
  );

  const tracks =
    search.artiste && artist ? (
      search.album ? (
        <Section
          title={search.album}
          aside={
            <span className={css({ display: "flex", gap: "12px", fontSize: "13px" })}>
              <Link
                to={to}
                params={params}
                search={step({ album: null })}
                className={css({ color: "muted", display: { lg: "none" } })}
              >
                {m.explore_back()}
              </Link>
              <a
                href={albumHref(userName, search.artiste, search.album)}
                className={css({ color: "violet" })}
              >
                {m.explore_album_page()}
              </a>
            </span>
          }
        >
          {!album || album.tracks.length === 0 ? (
            <Empty>{m.explore_nothing_here()}</Empty>
          ) : (
            <RankedRows
              rows={album.tracks.map((t) => ({
                key: t.trackName,
                value: t.listenCount,
                valueLabel: plays(t.listenCount),
                title: (
                  <a
                    href={trackHref(userName, {
                      artist: album.artist,
                      track: t.trackName,
                      album: album.album,
                    })}
                  >
                    {t.trackName}
                  </a>
                ),
              }))}
            />
          )}
        </Section>
      ) : (
        <Section title={m.explore_top_tracks()}>
          <RankedRows
            rows={artist.topTracks.map((t) => ({
              key: `${t.track}\u0000${t.album ?? ""}`,
              value: t.listenCount,
              valueLabel: plays(t.listenCount),
              title: (
                <a
                  href={trackHref(userName, {
                    artist: artist.artist,
                    track: t.track,
                    album: t.album,
                  })}
                >
                  {t.track}
                </a>
              ),
              sub: t.album ?? undefined,
            }))}
          />
        </Section>
      )
    ) : null;

  // On phones only the deepest open step shows (with a back link); wide screens show the whole path.
  const depth = search.album ? 2 : search.artiste ? 1 : 0;
  const column = (level: number) =>
    css({
      display: { base: level === depth ? "flex" : "none", lg: "flex" },
      flexDirection: "column",
      gap: "24px",
      minWidth: 0,
    });

  return (
    <Screen
      title={m.explore_title()}
      lead={m.explore_lead()}
      aside={
        <Choices label={m.explore_period()}>
          {periodOptions().map((p) => (
            <Link
              key={p.value}
              to={to}
              params={params}
              search={step({ periode: p.value })}
              {...chipProps(p.value === data.range)}
              resetScroll={false}
            >
              {p.label}
            </Link>
          ))}
        </Choices>
      }
    >
      <div
        className={css({
          display: "grid",
          gridTemplateColumns: { base: "minmax(0, 1fr)", lg: "repeat(3, minmax(0, 1fr))" },
          gap: { base: "24px", lg: "28px" },
          alignItems: "start",
        })}
      >
        <div className={column(0)}>{artists}</div>
        <div className={column(1)}>{albums}</div>
        <div className={column(2)}>{tracks ?? (search.artiste ? null : <span />)}</div>
      </div>
    </Screen>
  );
}

const subTitle = css({
  m: 0,
  fontSize: "12px",
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  color: "muted",
});

function Count({ n }: { n: number }) {
  return <span className={css({ fontSize: "13px", color: "muted" })}>{formatCount(n)}</span>;
}

function Hint({ children }: { children: string }) {
  return (
    <p
      className={css({
        m: 0,
        p: "20px",
        borderRadius: "14px",
        border: "1px dashed token(colors.dashed)",
        color: "muted",
        fontSize: "14px",
        display: { base: "none", lg: "block" },
      })}
    >
      {children}
    </p>
  );
}
