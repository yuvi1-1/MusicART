import { Link } from "react-router-dom";

function SiteFooter() {
  return (
    <footer className="site-footer">
      <Link to="/privacy">Privacy</Link>
      <a href="https://github.com/yuvi1-1/MusicART/issues" target="_blank" rel="noreferrer">Report a problem</a>
      <span>Covers, details and song previews come from Apple Music. Stories come from Wikipedia.</span>
    </footer>
  );
}

export default SiteFooter;
