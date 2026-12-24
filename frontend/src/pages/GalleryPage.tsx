import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { formOf } from "../../../shared/print-engine.mjs";
import BlockLink from "../components/BlockLink";
import FollowButton from "../components/FollowButton";
import FourSheet from "../components/FourSheet";
import { LoadFailed, Loading, Notice } from "../components/Notice";
import PrintWall from "../components/PrintWall";
import { ListCards } from "../components/Shelf";
import { api, errorText, useApi } from "../lib/api";
import { updateUser, useUser } from "../lib/session";
import { FORMS, monthOf, plural, useTitle } from "../lib/words";
import type { AlbumList, Connection, Pick, Print, User } from "../types";

interface Gallery {
  owner: { username: string; handle: string; bio: string; joined: string };
  follow: Connection;
  years: { year: number; count: number }[];
  four: Pick[];
  lists: AlbumList[];
  prints: Print[];
}

const ORDERS = ["Month", "Mood", "Colour"] as const;
type Order = (typeof ORDERS)[number];

/** Where a print's main colour sits on the colour wheel. Greys go last. */
function hue(print: Print) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(print.art.palette[2].slice(i, i + 2), 16));
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  if (range < 18) return 400;
  const h = max === r ? (g - b) / range : max === g ? 2 + (b - r) / range : 4 + (r - g) / range;
  return (h * 60 + 360) % 360;
}

function arrange(prints: Print[], order: Order): { title: string; prints: Print[] }[] {
  if (order === "Colour") return [{ title: "", prints: [...prints].sort((a, b) => hue(a) - hue(b)) }];
  if (order === "Mood") {
    return (["ring", "bloom", "tide", "storm"] as const)
      .map((form) => ({ title: `${FORMS[form].many}, ${FORMS[form].mood}`, prints: prints.filter((p) => formOf(p.art.energy, p.art.light) === form) }))
      .filter((group) => group.prints.length > 0);
  }
  const months = new Map<string, Print[]>();
  for (const print of prints) {
    const month = monthOf(print.listenedOn);
    months.set(month, [...(months.get(month) ?? []), print]);
  }
  return [...months].map(([title, list]) => ({ title, prints: list }));
}

function Bio({ bio, onSaved }: { bio: string; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(bio);
  const [problem, setProblem] = useState("");

  async function save(event: FormEvent) {
    event.preventDefault();
    try {
      const { user } = await api<{ user: User }>("/auth/me", { method: "PATCH", body: { bio: text } });
      updateUser(user);
      setEditing(false);
      onSaved();
    } catch (error) {
      setProblem(errorText(error));
    }
  }

  if (!editing) {
    return (
      <p>
        {bio} <button type="button" className="link" onClick={() => setEditing(true)}>{bio ? "Edit" : "Add a line about yourself"}</button>
      </p>
    );
  }
  return (
    <form className="bio" onSubmit={save}>
      <label>
        About you
        <input value={text} maxLength={200} autoFocus onChange={(event) => setText(event.target.value)} />
      </label>
      <button className="button">Save</button>
      {problem && <p className="problem" role="alert">{problem}</p>}
    </form>
  );
}

function GalleryPage({ handle }: { handle: string }) {
  const user = useUser();
  const [order, setOrder] = useState<Order>("Month");
  const [copied, setCopied] = useState("");
  const [changed, setChanged] = useState<Connection>();
  const { data, error, loading, reload } = useApi<Gallery>(`/galleries/${encodeURIComponent(handle)}`);
  const groups = useMemo(() => (data ? arrange(data.prints, order) : []), [data, order]);
  useTitle(data && `${data.owner.username}’s gallery`);

  if (loading) return <Loading what="gallery" />;
  if (!data) {
    if (error?.status === 404) return <Notice title={error.message}><Link className="button" to="/">Go home</Link></Notice>;
    return <LoadFailed message={error?.message ?? ""} onRetry={reload} />;
  }

  const { owner, prints, four, lists } = data;
  const isOwner = user?.handle === owner.handle;
  const follow = changed ?? data.follow;
  // Owners see a year as soon as it starts. Others see it once there is something to see.
  const years = data.years.filter(({ count }) => count >= (isOwner ? 1 : 3)).slice(0, 5);

  async function copyLink() {
    const url = `${location.origin}/@${owner.handle}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied("Link copied");
    } catch {
      setCopied(url);
    }
  }

  return (
    <>
      <section className="gallery-head">
        <h1 className={owner.username.length <= 12 ? "title-wide" : ""}>{owner.username}</h1>
        {isOwner ? <Bio key={owner.bio} bio={owner.bio} onSaved={reload} /> : owner.bio && <p>{owner.bio}</p>}
        <p className="hint">{plural(prints.length, "print")}, gallery opened {monthOf(owner.joined)}</p>
        <p className="follow-counts">
          <Link to={`/@${owner.handle}/followers`}>{plural(follow.followers, "follower")}</Link>
          <Link to={`/@${owner.handle}/following`}>Follows {plural(follow.following, "person", "people")}</Link>
          {follow.followsYou && !isOwner && <span className="hint">Follows you</span>}
        </p>
        {years.length > 0 && (
          <p className="years">
            {years.map(({ year }) => <Link key={year} to={`/@${owner.handle}/${year}`}>{year} in one print</Link>)}
          </p>
        )}
        {!isOwner && (
          <div className="actions">
            {!follow.isBlocked && <FollowButton
              key={`${user?.handle}${follow.isBlocked}`}
              person={owner}
              isFollowing={follow.isFollowing}
              followsYou={follow.followsYou}
              onChange={setChanged}
            />}
            {prints.length > 0 && <Link className="button" to={user ? `/duet/${owner.handle}/${user.handle}` : `/duet/${owner.handle}`}>Duet</Link>}
          </div>
        )}
        {isOwner && (
          <div className="actions">
            <button type="button" className="button" onClick={copyLink}>Copy gallery link</button>
            <Link className="button" to={`/duet/${owner.handle}`}>Make a duet</Link>
            <Link to="/lists/new">Start a list</Link>
            <Link to="/saved">Saved albums</Link>
            <Link to="/settings">Settings</Link>
            <span className="hint" role="status">{copied}</span>
          </div>
        )}
      </section>

      {four.length > 0 ? (
        <section>
          <h2>{owner.username}’s four</h2>
          <FourSheet picks={four} />
          <p className="below-wall"><Link to="/four">{isOwner ? "Change or share your four" : "Pick your own four"}</Link></p>
        </section>
      ) : (
        isOwner && (
          <section className="invite">
            <h2>Which four albums are you?</h2>
            <p>Pick four favourites for the top of your gallery, and get one picture to share.</p>
            <Link className="button button-main" to="/four">Pick your four</Link>
          </section>
        )
      )}

      {lists.length > 0 && (
        <section>
          <h2>Lists</h2>
          <ListCards lists={lists} />
        </section>
      )}

      {prints.length === 0 ? (
        <Notice title={isOwner ? "Your walls are empty" : "Nothing on the walls yet"}>
          {isOwner && <Link className="button button-main" to="/search">Find an album to print</Link>}
        </Notice>
      ) : (
        <>
          {prints.length > 1 && (
            <div className="arrange" role="group" aria-label="Arrange by">
              <span>Arrange by</span>
              {ORDERS.map((name) => (
                <button key={name} type="button" aria-pressed={order === name} onClick={() => setOrder(name)}>{name}</button>
              ))}
            </div>
          )}
          {groups.map((group) => (
            <section key={group.title || order}>
              {group.title && <h2>{group.title}</h2>}
              <PrintWall prints={group.prints} caption="album" feature={order === "Month"} />
            </section>
          ))}
        </>
      )}
      {user && !isOwner && <BlockLink person={owner} isBlocked={follow.isBlocked} onChange={setChanged} />}
    </>
  );
}

export default GalleryPage;
