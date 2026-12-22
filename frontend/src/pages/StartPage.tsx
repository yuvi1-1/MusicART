import { Link, Navigate } from "react-router-dom";
import PrintCanvas from "../components/PrintCanvas";
import SearchForm from "../components/SearchForm";
import { removeDraft, useDrafts } from "../lib/drafts";
import { useUser } from "../lib/session";
import { printLabel, useTitle } from "../lib/words";

/** Prints made before signing up, waiting for a gallery. */
function StartPage() {
  const drafts = useDrafts();
  const user = useUser();
  useTitle("Your first prints");

  if (user && drafts.length === 0) return <Navigate to={`/@${user.handle}`} replace />;
  const few = drafts.length > 0 && drafts.length < 3;

  return (
    <>
      <section className="again">
        <h1>{drafts.length === 0 ? "Make your first print" : drafts.length === 1 ? "Your first print" : `Your first ${drafts.length} prints`}</h1>
        {drafts.length > 0 && (
          <>
            <p>They are only on this device for now. Create an account to hang them in your gallery.</p>
            <div className="actions">
              <Link className="button button-main" to="/register">Create your gallery</Link>
              <Link to="/login">I have an account</Link>
            </div>
          </>
        )}
      </section>
      {drafts.length > 0 && (
        <ul className="wall">
          {drafts.map((draft) => (
            <li key={draft.id}>
              <PrintCanvas art={draft.art} label={printLabel(draft)} drawOn />
              <span className="wall-caption">
                <b>{draft.albumName}</b>
                <span>{draft.artistName}</span>
                <button type="button" className="link" onClick={() => removeDraft(draft.id)}>Remove</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {(few || drafts.length === 0) && (
        <section className="again">
          {few && <h2>Add another album you love</h2>}
          <SearchForm large />
        </section>
      )}
    </>
  );
}

export default StartPage;
