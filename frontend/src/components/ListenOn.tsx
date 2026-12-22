import { Fragment, useState, type ReactNode } from "react";
import { APPS, chooseApp, useChosenApp, type FullAlbumIds } from "../lib/apps";
import { useApi } from "../lib/api";
import { stop } from "../lib/player";
import { plural } from "../lib/words";
import type { Album } from "../types";

/** Links to hear something in full. The app someone uses last comes first next time. */
export function AppLinks({ linkTo, label }: { linkTo: (app: (typeof APPS)[number]) => string; label: string }) {
  const chosen = useChosenApp();
  const apps = chosen ? [chosen, ...APPS.filter((app) => app !== chosen)] : APPS;
  return (
    <p className="apps">
      <span>{label}</span>
      {apps.map((app) => (
        <a key={app.id} href={linkTo(app)} target="_blank" rel="noreferrer" onClick={() => { chooseApp(app.id); stop(); }}>{app.name}</a>
      ))}
    </p>
  );
}

function Frame({ title, url, height }: { title: string; url: string; height: number }) {
  return <iframe src={url} height={height} title={title} loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" />;
}

/** A player that plays whole songs only to people with a plan. */
function PlanPlayer({ app, ...frame }: { app: string; title: string; url: string; height: number }) {
  return (
    <>
      <Frame {...frame} />
      <p className="hint">Whole songs play if you are logged in to {app} here with a paid plan. Otherwise you hear clips.</p>
    </>
  );
}

/** The album's songs from YouTube, looked up the first time anyone asks. */
function YoutubePlayer({ album, ids }: { album: Album; ids: FullAlbumIds }) {
  const { data, error, loading, reload } = useApi<{ videos: string[] }>(`/music/albums/${album.albumId}/youtube`);
  const youtubeMusic = APPS.find((app) => app.id === "youtube")!;
  const elsewhere = <a href={youtubeMusic.album(album, ids)} target="_blank" rel="noreferrer">Look on YouTube Music</a>;

  if (loading) return <p className="hint" role="status">Looking for the songs on YouTube</p>;
  if (error || !data) {
    return (
      <p role="alert">
        {error?.message} <button type="button" className="link" onClick={reload}>Try again</button> or {elsewhere}.
      </p>
    );
  }
  if (!data.videos.length) return <p>YouTube does not have this whole album. {elsewhere}</p>;

  // YouTube plays the list and skips the video in the address, so the first
  // song has to be in both.
  const queue = `${data.videos[0]}?playlist=${data.videos.join(",")}`;
  const total = album.tracks.length;
  return (
    <>
      <Frame title={`${album.name} on YouTube`} url={`https://www.youtube-nocookie.com/embed/${queue}`} height={380} />
      <p className="hint">
        Whole songs, no account needed. {data.videos.length < total && `YouTube has ${data.videos.length} of the ${plural(total, "song")}. `}
        Some may not play in every country. <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">YouTube’s terms</a>
      </p>
    </>
  );
}

/** The album in full, on this page. Nothing loads from another company until it is asked for. */
export function FullAlbum({ album, ids, hasYoutube }: { album: Album; ids: FullAlbumIds; hasYoutube: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const players: Record<string, ReactNode> = {
    ...(hasYoutube && { YouTube: <YoutubePlayer album={album} ids={ids} /> }),
    ...(ids.spotifyId && {
      Spotify: <PlanPlayer app="Spotify" title={`${album.name} on Spotify`} url={`https://open.spotify.com/embed/album/${encodeURIComponent(ids.spotifyId)}`} height={380} />,
    }),
    "Apple Music": <PlanPlayer app="Apple Music" title={`${album.name} on Apple Music`} url={`https://embed.music.apple.com/us/album/${album.albumId}`} height={450} />,
  };

  return (
    <div className="full-album">
      <p className="apps">
        <span>Play it all here with</span>
        {Object.keys(players).map((name) => (
          <button key={name} type="button" className="link" aria-pressed={name === open} onClick={() => { stop(); setOpen(name === open ? null : name); }}>
            {name}
          </button>
        ))}
      </p>
      {open && <Fragment key={open}>{players[open]}</Fragment>}
    </div>
  );
}
