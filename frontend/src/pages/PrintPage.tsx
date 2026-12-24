import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import ColourBar from "../components/ColourBar";
import Comments from "../components/Comments";
import FollowButton from "../components/FollowButton";
import LikeButton from "../components/LikeButton";
import { LoadFailed, Loading, Notice } from "../components/Notice";
import PlayablePrint from "../components/PlayablePrint";
import PrintWall from "../components/PrintWall";
import { Stars } from "../components/Stars";
import { api, errorText, useApi } from "../lib/api";
import { useRoom } from "../lib/room";
import { printPoster, sharePoster } from "../lib/share";
import { formFor, listenText, longDate, printLabel, titleWidth, useTitle } from "../lib/words";
import type { Album, Connection, Print } from "../types";

function Actions({ print, follow }: { print: Print; follow: Connection }) {
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const [confirming, setConfirming] = useState(false);

  async function share() {
    setMessage("Making your picture");
    try {
      const result = await sharePoster(printPoster(print));
      setMessage(result === "saved" ? "Picture saved to your downloads" : "");
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${location.origin}/p/${print.id}`);
      setMessage("Link copied");
    } catch {
      setMessage(`Copy this link: ${location.origin}/p/${print.id}`);
    }
  }

  async function remove() {
    try {
      await api(`/prints/${print.id}`, { method: "DELETE" });
      navigate(`/@${print.user.handle}`, { replace: true });
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  return (
    <>
      <div className="actions">
        {print.isOwner ? (
          <button type="button" className="button button-main" onClick={share}>Share picture</button>
        ) : (
          <Link className="button button-main" to={`/album/${print.albumId}/new`}>Make your own print</Link>
        )}
        {!print.isSealed && <LikeButton print={print} />}
        {!print.isOwner && <FollowButton person={print.user} isFollowing={follow.isFollowing} followsYou={follow.followsYou} />}
        <button type="button" className="button" onClick={copy}>Copy link</button>
        {print.isOwner && <Link to={`/p/${print.id}/edit`}>Edit</Link>}
        {print.isOwner && !confirming && <button type="button" className="link" onClick={() => setConfirming(true)}>Delete</button>}
      </div>
      {confirming && (
        <div className="confirm">
          <p>Delete this print? It cannot be brought back.</p>
          <div className="actions">
            <button type="button" className="button button-danger" onClick={remove}>Delete print</button>
            <button type="button" className="button" onClick={() => setConfirming(false)}>Keep it</button>
          </div>
        </div>
      )}
      <p className="hint" role="status">{message}</p>
    </>
  );
}

function PrintPage() {
  const { id } = useParams();
  const fresh = Boolean(useLocation().state?.fresh);
  const { data, error, loading, reload } = useApi<{ print: Print; follow: Connection }>(`/prints/${id}`);
  const { print, follow } = data ?? {};
  const others = useApi<{ prints: Print[] }>(print ? `/music/albums/${print.albumId}/prints` : null);
  const album = useApi<{ album: Album }>(print ? `/music/albums/${print.albumId}` : null).data?.album;
  useRoom(print?.art.palette);
  useTitle(print && `${print.albumName}, as heard by ${print.user.username}`);

  if (loading) return <Loading what="print" />;
  if (!print || !follow) {
    if (error?.status === 404) {
      return <Notice title="This print has been taken down"><Link className="button" to="/">See fresh prints</Link></Notice>;
    }
    return <LoadFailed message={error?.message ?? ""} onRetry={reload} />;
  }

  const rest = others.data?.prints.filter((other) => other.id !== print.id) ?? [];
  return (
    <>
      <article className="exhibit">
        <div className="exhibit-print">
          <PlayablePrint key={print.id} album={album} art={print.art} label={printLabel(print, print.user.username)} drawOn={fresh} />
          <ColourBar palette={print.art.palette} />
        </div>
        <div className="exhibit-words">
          <h1 className={titleWidth(print.albumName)}><Link to={`/album/${print.albumId}`}>{print.albumName}</Link></h1>
          <p className="album-artist">{album?.artistId ? <Link to={`/artist/${album.artistId}`}>{print.artistName}</Link> : print.artistName}</p>
          <Stars rating={print.art.rating} />
          <p>
            Heard by <Link to={`/@${print.user.handle}`}>{print.user.username}</Link> on {longDate(print.listenedOn)}.{" "}
            {listenText(print.listenNumber) && `${listenText(print.listenNumber)}. `}
            It felt {formFor(print.art).mood}.
          </p>
          {print.favouriteTrackName && <p>Favourite song: {print.favouriteTrackName}</p>}
          {print.note && <blockquote>{print.note}</blockquote>}
          {print.note && print.noteVisibility === "me" && <p className="hint">Only you can read this note.</p>}
          {print.isSealed && <p className="hint">Hidden from everyone else until your club finishes this album.</p>}
          <Actions key={print.id} print={print} follow={follow} />
          <p><Link to={`/album/${print.albumId}`}>Songs and story of this album</Link></p>
        </div>
      </article>
      {!print.isSealed && <Comments key={print.id} print={print} />}
      {rest.length > 0 && (
        <div className="neutral">
          <section>
            <h2>More ways it was heard</h2>
            <PrintWall prints={rest} caption="person" />
          </section>
        </div>
      )}
    </>
  );
}

export default PrintPage;
