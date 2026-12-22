import { Link } from "react-router-dom";
import { plural } from "../lib/words";
import type { FoundPerson } from "../types";
import FollowButton from "./FollowButton";
import PrintCanvas from "./PrintCanvas";

/** People, each shown by the newest print on their wall. */
function PeopleList({ people }: { people: FoundPerson[] }) {
  return (
    <ul className="people">
      {people.map((person) => (
        <li key={person.handle}>
          <Link to={`/@${person.handle}`}>
            {person.latest ? <PrintCanvas art={person.latest} label="" /> : <span className="no-print" />}
            <span>
              <b>{person.username}</b>
              <span>{person.reason ?? (person.printCount ? plural(person.printCount, "print") : "No prints yet")}</span>
            </span>
          </Link>
          <FollowButton person={person} isFollowing={person.isFollowing} followsYou={person.reason === "Follows you"} />
        </li>
      ))}
    </ul>
  );
}

export default PeopleList;
