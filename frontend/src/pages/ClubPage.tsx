import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { LoadFailed, Loading, Notice } from "../components/Notice";
import PrintCanvas from "../components/PrintCanvas";
import { Stars } from "../components/Stars";
import { api, errorText, useApi } from "../lib/api";
import { compare } from "../lib/compare";
import { useUser } from "../lib/session";
import { shareLink } from "../lib/share";
import { plural, printLabel, timeLeft, titleWidth, useTitle } from "../lib/words";
import type { AlbumSummary, ClubDetails, Print } from "../types";

const SEEN = "musicart_reveals";

function seenReveals(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(SEEN) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

/** Find and choose the album for the next week. */
function Picker({ clubId, onPicked }: { clubId: string; onPicked: () => void }) {
  const [text, setText] = useState("");
  const [term, setTerm] = useState("");
  const [problem, setProblem] = useState("");
  const { data, error, loading } = useApi<{ albums: AlbumSummary[] }>(term ? `/music/search?q=${encodeURIComponent(term)}` : null);

  async function pick(albumId: string) {
    setProblem("");
    try {
      await api(`/clubs/${clubId}/rounds`, { method: "POST", body: { albumId } });
      onPicked();
    } catch (caught) {
      setProblem(errorText(caught));
    }
  }

  function search(event: FormEvent) {
    event.preventDefault();
    setTerm(text.trim());
  }

  return (
    <div className="picker">
      <form role="search" className="search search-large" onSubmit={search}>
        <input type="search" aria-label="Search for an album to pick" placeholder="Album or artist" maxLength={80} value={text} onChange={(event) => setText(event.target.value)} />
        <button type="submit">Search</button>
      </form>
      {(problem || error) && <p className="problem" role="alert">{problem || error?.message}</p>}
      {loading && <p className="hint" role="status">Searching</p>}
      {data?.albums.length === 0 && <p>Nothing found. Check the spelling, or try the artist’s name.</p>}
      {data && data.albums.length > 0 && (
        <ul className="albums">
          {data.albums.slice(0, 12).map((album) => (
            <li key={album.albumId}>
              <img src={album.artworkUrl} alt="" width="300" height="300" loading="lazy" />
              <b>{album.name}</b>
              <span>{album.artistName}</span>
              <button type="button" className="button" aria-label={`Pick ${album.name}`} onClick={() => pick(album.albumId)}>Pick this</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The open week: who is done, with every print still under its cover. */
function ThisWeek({ details, onChange }: { details: ClubDetails; onChange: () => void }) {
  const { club, current } = details;
  const [message, setMessage] = useState("");
  if (!current) return null;

  const missing = current.members.filter((member) => !member.isDone);
  const alone = club.members.length < 2;

  async function remind() {
    const who = missing.map((member) => member.username).join(" and ");
    setMessage(await shareLink(`${club.name} is waiting for ${who} to finish ${current!.albumName}.`, `${location.origin}/club/${club.id}`));
  }

  async function change() {
    try {
      await api(`/clubs/${club.id}/rounds/current`, { method: "DELETE" });
      onChange();
    } catch (caught) {
      setMessage(errorText(caught));
    }
  }

  return (
    <section>
      <div className="week">
        <img src={current.artworkUrl} alt={`Cover of ${current.albumName}`} width="300" height="300" />
        <div>
          <h2>This week: <Link to={`/album/${current.albumId}`}>{current.albumName}</Link></h2>
          <p>{current.artistName}. Picked by {current.pickedBy}.</p>
          <p>{timeLeft(current.endsAt)}</p>
          <div className="actions">
            {current.myPrint ? (
              missing.length > 0 && !alone && <button type="button" className="button" onClick={remind}>Remind {plural(missing.length, "friend")}</button>
            ) : (
              <Link className="button button-main" to={`/album/${current.albumId}/new?club=${club.id}`}>Make your print</Link>
            )}
            {current.canCancel && <button type="button" className="link" onClick={change}>Change the album</button>}
          </div>
          <p className="hint" role="status">{message}</p>
        </div>
      </div>

      <ul className="wall">
        {current.members.map((member) => {
          const mine = current.myPrint?.user.handle === member.handle ? current.myPrint : null;
          return (
            <li key={member.id}>
              {mine ? (
                <Link to={`/p/${mine.id}`}><PrintCanvas art={mine.art} label={printLabel(mine)} /></Link>
              ) : (
                <div className={member.isDone ? "cover" : "cover cover-empty"} />
              )}
              <span className="wall-caption">
                <b>{member.username}</b>
                <span>{mine ? "Only you can see this" : member.isDone ? "Done, under cover" : "Still listening"}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="hint below-wall">
        {alone ? "Invite at least one friend. Prints are revealed when everyone is done." : "The covers come off when everyone is done, or when the week ends."}
      </p>
    </section>
  );
}

/** A finished week. The newest one stays covered until this person reveals it. */
function Finished({ round, isNewest }: { round: ClubDetails["past"][number]; isNewest: boolean }) {
  const [open, setOpen] = useState(() => !isNewest || round.prints.length === 0 || seenReveals().includes(round.id));
  const [drawOn, setDrawOn] = useState(false);

  function reveal() {
    setOpen(true);
    setDrawOn(true);
    try {
      localStorage.setItem(SEEN, JSON.stringify([...seenReveals(), round.id].slice(-100)));
    } catch {
      // Without storage, the covers are simply back next time.
    }
  }

  const title = <Link to={`/album/${round.albumId}`}>{round.albumName}</Link>;
  if (round.prints.length === 0) {
    return <section><h2>{title}</h2><p>Nobody finished this one.</p></section>;
  }

  return (
    <section>
      <h2>{open ? title : `${round.albumName} is ready`}</h2>
      {!open && <button type="button" className="button button-main reveal" onClick={reveal}>Take the covers off</button>}
      {open && <ul className="verdicts">{compare(round.prints).map((line) => <li key={line}>{line}</li>)}</ul>}
      <ul className="wall">
        {round.prints.map((print: Print) => (
          <li key={print.id}>
            {open ? (
              <Link to={`/p/${print.id}`}>
                <PrintCanvas art={print.art} label={printLabel(print, print.user.username)} drawOn={drawOn} />
                <span className="wall-caption">
                  <b>{print.user.username}</b>
                  <Stars rating={print.art.rating} />
                  {print.note && <q>{print.note}</q>}
                </span>
              </Link>
            ) : (
              <>
                <div className="cover" />
                <span className="wall-caption"><b>{print.user.username}</b></span>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Members({ details, onChange }: { details: ClubDetails; onChange: () => void }) {
  const { club } = details;
  const user = useUser();
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const [asking, setAsking] = useState<string | null>(null);

  async function invite() {
    setMessage(await shareLink(`Join ${club.name} on MusicART. We hear one album a week together.`, `${location.origin}/join/${club.inviteCode}`));
  }

  async function remove(id: string) {
    try {
      await api(`/clubs/${club.id}/members/${id}`, { method: "DELETE" });
      if (id === "me") return navigate("/clubs", { replace: true });
      setAsking(null);
      onChange();
    } catch (caught) {
      setMessage(errorText(caught));
    }
  }

  const last = club.members.length === 1;
  return (
    <section className="members">
      <h2>{plural(club.members.length, "member")}</h2>
      <ul>
        {club.members.map((member) => (
          <li key={member.id}>
            <Link to={`/@${member.handle}`}>{member.username}</Link>
            {club.isOwner && member.id !== user?.id && (
              asking === member.id ? (
                <span className="actions">
                  <button type="button" className="button button-danger" onClick={() => remove(member.id)}>Remove {member.username}</button>
                  <button type="button" className="link" onClick={() => setAsking(null)}>Keep</button>
                </span>
              ) : (
                <button type="button" className="link" aria-label={`Remove ${member.username}`} onClick={() => setAsking(member.id)}>Remove</button>
              )
            )}
          </li>
        ))}
      </ul>
      <div className="actions">
        {club.isFull ? <span className="hint">The club is full</span> : <button type="button" className="button" onClick={invite}>Invite friends</button>}
        {asking === "me" ? (
          <>
            <button type="button" className="button button-danger" onClick={() => remove("me")}>{last ? "Close the club" : "Leave club"}</button>
            <button type="button" className="link" onClick={() => setAsking(null)}>Stay</button>
          </>
        ) : (
          <button type="button" className="link" onClick={() => setAsking("me")}>{last ? "Close the club" : "Leave club"}</button>
        )}
      </div>
      <p className="hint" role="status">{message}</p>
    </section>
  );
}

function ClubPage() {
  const { id } = useParams();
  const user = useUser();
  const { data, error, loading, reload } = useApi<ClubDetails>(user ? `/clubs/${id}` : null);
  useTitle(data?.club.name);

  // Someone may have finished while this tab was in the background.
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible") reload();
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [reload]);

  if (!user) return <Navigate to={`/login?next=/club/${id}`} replace />;
  if (loading) return <Loading what="club" />;
  if (!data) {
    if (error?.status === 404) {
      return <Notice title="You are not in this club"><p>Ask a member for the invite link.</p><Link className="button" to="/clubs">Your clubs</Link></Notice>;
    }
    return <LoadFailed message={error?.message ?? ""} onRetry={reload} />;
  }

  const { club, current, past } = data;
  const myTurn = club.nextPicker.id === user.id;
  const heard = past.filter((round) => round.prints.length > 0).length;

  return (
    <>
      <section className="gallery-head">
        <h1 className={titleWidth(club.name)}>{club.name}</h1>
        <p className="hint">
          {club.members.map((member) => member.username).join(", ")}
          {heard > 0 && `. ${plural(heard, "album")} heard together.`}
        </p>
      </section>

      {current && <ThisWeek details={data} onChange={reload} />}
      {!current && past[0] && <Finished key={past[0].id} round={past[0]} isNewest />}
      {!current && (
        <section>
          <h2>{myTurn ? "Your turn to pick the album" : `${club.nextPicker.username}’s turn to pick the album`}</h2>
          {!myTurn && <p className="hint pick-hint">You can pick for {club.nextPicker.username} if they are busy.</p>}
          <Picker clubId={club.id} onPicked={reload} />
        </section>
      )}

      <Members details={data} onChange={reload} />

      {(current ? past : past.slice(1)).map((round) => <Finished key={round.id} round={round} isNewest={false} />)}
    </>
  );
}

export default ClubPage;
