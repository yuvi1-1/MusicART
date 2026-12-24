import { Link, useLocation } from "react-router-dom";
import { useDrafts } from "../lib/drafts";
import { useNews } from "../lib/news";
import { useUser } from "../lib/session";
import { plural } from "../lib/words";
import SearchForm from "./SearchForm";

function SiteHeader() {
  const user = useUser();
  const drafts = useDrafts();
  const { pathname } = useLocation();
  const news = useNews(user?.handle, pathname);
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
            <Link to="/activity" className="bell" aria-label={news ? `Activity, ${plural(news, "new thing")}` : "Activity"}>
              <span className="only-large">Activity</span>
              <svg className="icon only-small" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500a6.500 6.500 0 0 0-6.500 6.500v4.700L3.800 17h16.400l-1.700-3.300V9A6.500 6.500 0 0 0 12 2.500zM9.500 18.500a2.500 2.500 0 0 0 5 0z" /></svg>
              {news > 0 && <b>{news > 50 ? "50+" : news}</b>}
            </Link>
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
