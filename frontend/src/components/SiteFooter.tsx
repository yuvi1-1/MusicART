import { Link } from "react-router-dom";

function SiteFooter() {
  return (
    <footer className="site-footer">
      <Link to="/privacy">Privacy</Link>
      <a href="https://github.com/yuvi1-1/MusicART/issues" target="_blank" rel="noreferrer">Report a problem</a>
      <span>Album covers and details come from Apple Music.</span>
    </footer>
  );
}

export default SiteFooter;
