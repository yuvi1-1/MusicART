import { useState, type FormEvent } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { api, errorText } from "../lib/api";
import { useUser } from "../lib/session";
import { useTitle } from "../lib/words";
import type { AlbumList } from "../types";

function NewListPage() {
  const user = useUser();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const albumId = params.get("album") ?? undefined;
  const [form, setForm] = useState({ title: "", about: "" });
  const [problem, setProblem] = useState("");
  useTitle("New list");

  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(`/lists/new${albumId ? `?album=${albumId}` : ""}`)}`} replace />;

  async function create(event: FormEvent) {
    event.preventDefault();
    setProblem("");
    try {
      const { list } = await api<{ list: AlbumList }>("/lists", { method: "POST", body: { ...form, albumId } });
      navigate(`/list/${list.id}`, { replace: true });
    } catch (error) {
      setProblem(errorText(error));
    }
  }

  return (
    <section className="again">
      <h1>Start a list</h1>
      <form className="fields list-form" onSubmit={create}>
        <label>
          Name
          <input required autoFocus maxLength={80} placeholder="Albums for a long train ride" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
        </label>
        <label>
          <span>What it is about <span className="optional">(optional)</span></span>
          <textarea rows={2} maxLength={300} value={form.about} onChange={(event) => setForm({ ...form, about: event.target.value })} />
        </label>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="actions"><button className="button button-main">Start list</button></div>
      </form>
    </section>
  );
}

export default NewListPage;
