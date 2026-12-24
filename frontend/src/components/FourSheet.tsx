import { Link } from "react-router-dom";
import { shortCredit, shortName } from "../lib/words";
import type { Pick } from "../types";
import PrintCanvas from "./PrintCanvas";

/** Four albums on one sheet, each on its own colour, with no gaps between. */
function FourSheet({ picks }: { picks: Pick[] }) {
  return (
    <ul className="four">
      {picks.map(({ albumId, albumName, artistName, art }) => (
        <li key={albumId}>
          <Link to={`/album/${albumId}`}>
            <PrintCanvas art={art} label={`${albumName} by ${artistName}, drawn`} />
            <span className="wall-caption">
              <b>{shortName(albumName)}</b>
              <span>{shortCredit(artistName)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default FourSheet;
