import { Link } from "react-router-dom";
import { Notice } from "../components/Notice";
import { useTitle } from "../lib/words";

function NotFoundPage() {
  useTitle("Page not found");
  return (
    <Notice title="There is no page here">
      <Link className="button" to="/">Go home</Link>
    </Notice>
  );
}

export default NotFoundPage;
