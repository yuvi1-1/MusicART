import { Link } from "react-router-dom";
import { LoadFailed, Loading, Notice } from "../components/Notice";
import PeopleList from "../components/PeopleList";
import { useApi } from "../lib/api";
import { useTitle } from "../lib/words";
import type { FoundPerson } from "../types";

interface Found {
  owner: { username: string; handle: string };
  people: FoundPerson[];
}

const TITLES = {
  followers: (name: string) => `Followers of ${name}`,
  following: (name: string) => `People ${name} follows`,
};

/** Everyone who follows someone, or everyone they follow. */
function PeoplePage({ handle, list }: { handle: string; list: "followers" | "following" }) {
  const { data, error, loading, reload } = useApi<Found>(`/people/${encodeURIComponent(handle)}/${list}`);
  const title = data && TITLES[list](data.owner.username);
  useTitle(title);

  if (loading) return <Loading what="people" />;
  if (!data) {
    if (error?.status === 404) return <Notice title={error.message}><Link className="button" to="/">Go home</Link></Notice>;
    return <LoadFailed message={error?.message ?? ""} onRetry={reload} />;
  }
  return (
    <>
      <section className="again">
        <h1>{title}</h1>
        <p><Link to={`/@${data.owner.handle}`}>Back to the gallery</Link></p>
      </section>
      {data.people.length > 0 ? <PeopleList people={data.people} /> : <Notice title="Nobody yet" />}
    </>
  );
}

export default PeoplePage;
