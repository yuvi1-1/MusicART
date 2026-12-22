import { useState } from "react";
import { APPS, chooseApp, useChosenApp, type FullAlbumIds } from "../lib/apps";
import { stop } from "../lib/player";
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

interface FullPlayer {
  name: string;
  url: string;
  height: number;
  note: string;
}

function playersFor(album: Album, { spotifyId, youtubeId }: FullAlbumIds): FullPlayer[] {
  const plan = (name: string) => `Whole songs play if you are logged in to ${name} here with a paid plan. Otherwise you hear clips.`;
  return [
    ...(youtubeId ? [{ name: "YouTube", url: `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(youtubeId)}`, height: 380, note: "Whole songs, no account needed. YouTube may not have every album in every country." }] : []),
    ...(spotifyId ? [{ name: "Spotify", url: `https://open.spotify.com/embed/album/${encodeURIComponent(spotifyId)}`, height: 380, note: plan("Spotify") }] : []),
    { name: "Apple Music", url: `https://embed.music.apple.com/us/album/${album.albumId}`, height: 450, note: plan("Apple Music") },
  ];
}

/** The album in full, on this page. Nothing loads from another company until it is asked for. */
export function FullAlbum({ album, ids }: { album: Album; ids: FullAlbumIds }) {
  const [open, setOpen] = useState<string | null>(null);
  const players = playersFor(album, ids);
  const shown = players.find((player) => player.name === open);

  return (
    <div className="full-album">
      <p className="apps">
        <span>Play it all here with</span>
        {players.map((player) => (
          <button key={player.name} type="button" className="link" aria-pressed={player.name === open}
            onClick={() => { stop(); setOpen(player.name === open ? null : player.name); }}>
            {player.name}
          </button>
        ))}
      </p>
      {shown && (
        <>
          <iframe key={shown.name} src={shown.url} height={shown.height} title={`${album.name} on ${shown.name}`} loading="lazy"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" />
          <p className="hint">{shown.note}</p>
        </>
      )}
    </div>
  );
}
