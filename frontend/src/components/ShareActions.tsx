import { useState, type ReactNode } from "react";
import { errorText } from "../lib/api";
import { sharePoster, type Poster } from "../lib/share";

interface Props {
  poster: Poster;
  /** The page to link to. */
  path: string;
  children?: ReactNode;
}

/** The two ways to send something: as a picture for a story, or as a link. */
function ShareActions({ poster, path, children }: Props) {
  const [message, setMessage] = useState("");

  async function share() {
    setMessage("Making your picture");
    try {
      setMessage((await sharePoster(poster)) === "saved" ? "Picture saved to your downloads" : "");
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function copy() {
    const url = location.origin + path;
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Link copied");
    } catch {
      setMessage(`Copy this link: ${url}`);
    }
  }

  return (
    <>
      <div className="actions">
        <button type="button" className="button button-main" onClick={share}>Share picture</button>
        <button type="button" className="button" onClick={copy}>Copy link</button>
        {children}
      </div>
      <p className="hint" role="status">{message}</p>
    </>
  );
}

export default ShareActions;
