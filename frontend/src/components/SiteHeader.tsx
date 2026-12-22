import { Link, useLocation } from "react-router-dom";
import { useDrafts } from "../lib/drafts";
import { useUser } from "../lib/session";
import SearchForm from "./SearchForm";

function SiteHeader() {
  const user = useUser();
  const drafts = useDrafts();
  const { pathname } = useLocation();
  const pageHasSearch = pathname === "/" || pathname === "/search";

  return (
    <header className="site-header">
      <Link to="/" className="wordmark">MusicART</Link>
      {!pageHasSearch && <SearchForm />}
      <nav aria-label="Main">
        {pathname !== "/search" && <Link to="/search" className="only-small">Search</Link>}
        {user ? (
          <>
            <Link to="/clubs">Clubs</Link>
            <Link to="/saved" className="only-large">Saved</Link>
            <Link to={`/@${user.handle}`}><span className="only-large">Your </span>gallery</Link>
          </>
        ) : (
          <>
            {drafts.length > 0 && <Link to="/start">Your prints</Link>}
            <Link to="/login">Log in</Link>
          </>
        )}
      </nav>
    </header>
  );
}

export default SiteHeader;
