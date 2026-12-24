import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AlbumSearch from "../components/AlbumSearch";
import { LoadFailed, Loading, Notice } from "../components/Notice";
import ShareActions from "../components/ShareActions";
import { Shelf } from "../components/Shelf";
import { api, errorText, useApi } from "../lib/api";
import { listPoster } from "../lib/share";
import { plural, titleWidth, useTitle } from "../lib/words";
import type { AlbumList } from "../types";

function EditList({ list, onDone }: { list: AlbumList; onDone: (saved?: AlbumList) => void }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: list.title, about: list.about, isPublic: list.isPublic });
  const [albums, setAlbums] = useState(list.albums);
  const [confirming, setConfirming] = useState(false);
  const [problem, setProblem] = useState("");

  function move(from: number, to: number) {
    const next = [...albums];
    next.splice(to, 0, ...next.splice(from, 1));
    setAlbums(next);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setProblem("");
    try {
      const body = { ...form, albums: albums.map(({ albumId, note }) => ({ albumId, note })) };
      onDone((await api<{ list: AlbumList }>(`/lists/${list.id}`, { method: "PATCH", body })).list);
    } catch (error) {
      setProblem(errorText(error));
    }
  }

  async function remove() {
    try {
      await api(`/lists/${list.id}`, { method: "DELETE" });
      navigate(`/@${list.user.handle}`, { replace: true });
    } catch (error) {
      setProblem(errorText(error));
    }
  }

  return (
    <section className="again">
      <h1>Edit list</h1>
      <form className="fields list-form" onSubmit={save}>
        <label>
          Name
          <input required maxLength={80} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
        </label>
        <label>
          <span>What it is about <span className="optional">(optional)</span></span>
          <textarea rows={2} maxLength={300} value={form.about} onChange={(event) => setForm({ ...form, about: event.target.value })} />
        </label>
        <fieldset>
          <legend>Who can see it</legend>
          <label><input type="radio" name="who" checked={form.isPublic} onChange={() => setForm({ ...form, isPublic: true })} /> Everyone</label>
          <label><input type="radio" name="who" checked={!form.isPublic} onChange={() => setForm({ ...form, isPublic: false })} /> Only me</label>
        </fieldset>
        {albums.length > 0 && (
          <ol className="list-albums is-editing">
            {albums.map((album, i) => (
              <li key={album.albumId}>
                <img src={album.artworkUrl.replace("600x600", "200x200")} alt="" width="100" height="100" loading="lazy" />
                <div>
                  <b>{album.name}</b>
                  <span>{album.artistName}</span>
                  <input aria-label={`Note about ${album.name}`} placeholder="Why it is here" maxLength={200} value={album.note}
                    onChange={(event) => setAlbums(albums.map((other) => (other === album ? { ...album, note: event.target.value } : other)))} />
                  <p className="comment-actions">
                    {i > 0 && <button type="button" className="link" aria-label={`Move ${album.name} up`} onClick={() => move(i, i - 1)}>Up</button>}
                    {i < albums.length - 1 && <button type="button" className="link" aria-label={`Move ${album.name} down`} onClick={() => move(i, i + 1)}>Down</button>}
                    {i > 1 && <button type="button" className="link" aria-label={`Move ${album.name} to the top`} onClick={() => move(i, 0)}>To the top</button>}
                    <button type="button" className="link" aria-label={`Take ${album.name} out`} onClick={() => setAlbums(albums.filter((other) => other !== album))}>Take out</button>
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="actions">
          <button className="button button-main">Save list</button>
          <button type="button" className="button" onClick={() => onDone()}>Cancel</button>
          {!confirming && <button type="button" className="link" onClick={() => setConfirming(true)}>Delete list</button>}
        </div>
      </form>
      {confirming && (
        <div className="confirm">
          <p>Delete this list? It cannot be brought back.</p>
          <div className="actions">
            <button type="button" className="button button-danger" onClick={remove}>Delete list</button>
            <button type="button" className="button" onClick={() => setConfirming(false)}>Keep it</button>
          </div>
        </div>
      )}
    </section>
  );
}

function ListPage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useApi<{ list: AlbumList }>(`/lists/${id}`);
  const [changed, setChanged] = useState<AlbumList>();
  const [editing, setEditing] = useState(false);
  const list = changed ?? data?.list;
  const palettes = useMemo(() => list?.albums.map((album) => album.palette) ?? [], [list]);
  useTitle(list && `${list.title}, a list by ${list.user.username}`);

  if (loading) return <Loading what="list" />;
  if (!list) {
    if (error?.status === 404) return <Notice title="This list is not here any more"><Link className="button" to="/">Go home</Link></Notice>;
    return <LoadFailed message={error?.message ?? ""} onRetry={reload} />;
  }

  if (editing) {
    return (
      <EditList
        list={list}
        onDone={(saved) => {
          if (saved) setChanged(saved);
          setEditing(false);
          window.scrollTo(0, 0);
        }}
      />
    );
  }

  return (
    <>
      <section className="again">
        <h1 className={titleWidth(list.title)}>{list.title}</h1>
        {list.about && <p className="lead">{list.about}</p>}
        <p>
          {plural(list.count, "album")} by <Link to={`/@${list.user.handle}`}>{list.user.username}</Link>
          {!list.isPublic && ". Only you can see this list."}
        </p>
        {palettes.length > 0 && <Shelf palettes={palettes} />}
        {palettes.length > 0 && list.isPublic ? (
          <ShareActions poster={listPoster(list)} path={`/list/${list.id}`}>
            {list.isOwner && <button type="button" className="button" onClick={() => setEditing(true)}>Edit list</button>}
          </ShareActions>
        ) : (
          list.isOwner && <div className="actions"><button type="button" className="button" onClick={() => setEditing(true)}>Edit list</button></div>
        )}
      </section>
      {list.albums.length > 0 && (
        <ol className="list-albums">
          {list.albums.map((album) => (
            <li key={album.albumId}>
              <Link to={`/album/${album.albumId}`} tabIndex={-1} aria-hidden="true"><img src={album.artworkUrl.replace("600x600", "300x300")} alt="" width="150" height="150" loading="lazy" /></Link>
              <div>
                <b><Link to={`/album/${album.albumId}`}>{album.name}</Link></b>
                <span>{album.artistName}</span>
                {album.note && <p>{album.note}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
      {list.isOwner && (
        <section>
          <h2>{list.albums.length ? "Add another album" : "Add the first album"}</h2>
          <AlbumSearch label="Search for an album to add" button="Add this" taken={list.albums.map((album) => album.albumId)}
            onPick={async (album) => setChanged((await api<{ list: AlbumList }>(`/lists/${list.id}/albums/${album.albumId}`, { method: "PUT" })).list)} />
        </section>
      )}
    </>
  );
}

export default ListPage;
