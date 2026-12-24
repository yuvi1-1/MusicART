import { Link } from "react-router-dom";
import type { Print } from "../types";
import { plural, printLabel, shortDate } from "../lib/words";
import PrintCanvas from "./PrintCanvas";

interface Props {
  prints: Print[];
  /** What to write under each print: whose it is, or which album. */
  caption: "person" | "album" | "both";
  /** Hang five-star prints at double size. */
  feature?: boolean;
  /** Open the print, or go straight to making your own of its album. */
  linkTo?: "print" | "album";
}

function PrintWall({ prints, caption, feature = false, linkTo = "print" }: Props) {
  return (
    <ul className="wall">
      {prints.map((print) => {
        const big = feature && print.art.rating === 5;
        return (
          <li key={print.id} className={big ? "is-big" : undefined}>
            <Link to={linkTo === "album" ? `/album/${print.albumId}/new` : `/p/${print.id}`}>
              <PrintCanvas art={print.art} label={printLabel(print, print.user.username)} />
              <span className="wall-caption">
                {caption !== "person" && <b>{print.albumName}</b>}
                {caption === "person" && <b>{print.user.username}</b>}
                <span>
                  {caption === "both" && print.user.username}
                  {caption === "album" && print.artistName}
                  {caption === "person" && shortDate(print.listenedOn)}
                </span>
                {Boolean(print.likes || print.comments) && (
                  <span>{[print.likes && plural(print.likes, "like"), print.comments && plural(print.comments, "comment")].filter(Boolean).join(", ")}</span>
                )}
                {print.isSealed && <em>Hidden until your club finishes</em>}
                {big && print.note && <q>{print.note}</q>}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default PrintWall;
