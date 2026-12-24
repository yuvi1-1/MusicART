import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, errorText, useApi } from "../lib/api";
import { useUser } from "../lib/session";
import type { AlbumList } from "../types";

function Lists({ albumId }: { albumId: string }) {
  const { data, error } = useApi<{ lists: (AlbumList & { hasAlbum: boolean })[] }>(`/lists/mine?album=${albumId}`);
  const [changed, setChanged] = useState<Record<string, boolean>>({});
  const [problem, setProblem] = useState("");

  async function toggle(id: string, has: boolean) {
    setProblem("");
    setChanged((now) => ({ ...now, [id]: !has }));
    try {
      await api(`/lists/${id}/albums/${albumId}`, { method: has ? "DELETE" : "PUT" });
    } catch (caught) {
      setChanged((now) => ({ ...now, [id]: has }));
      setProblem(errorText(caught));
    }
  }

  return (
    <div className="add-to-list">
      {data && data.lists.length > 0 && (
        <ul>
          {data.lists.map((list) => {
            const has = changed[list.id] ?? list.hasAlbum;
            return (
              <li key={list.id}>
                <label><input type="checkbox" checked={has} onChange={() => toggle(list.id, has)} /> {list.title}</label>
              </li>
            );
          })}
        </ul>
      )}
      {(problem || error) && <p className="problem" role="alert">{problem || error?.message}</p>}
      <Link to={`/lists/new?album=${albumId}`}>Start a new list with this album</Link>
    </div>
  );
}

function AddToList({ albumId }: { albumId: string }) {
  const user = useUser();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="button" aria-expanded={open} onClick={() => (user ? setOpen(!open) : navigate(`/register?next=/album/${albumId}`))}>
        Add to a list
      </button>
      {open && <Lists albumId={albumId} />}
    </>
  );
}

export default AddToList;
