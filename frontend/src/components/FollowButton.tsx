import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api, errorText } from "../lib/api";
import { useUser } from "../lib/session";
import type { Connection } from "../types";

interface Props {
  person: { username: string; handle: string };
  isFollowing: boolean;
  followsYou?: boolean;
  onChange?: (now: Connection) => void;
}

function FollowButton({ person, isFollowing, followsYou = false, onChange }: Props) {
  const user = useUser();
  const { pathname } = useLocation();
  const [following, setFollowing] = useState(isFollowing);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  if (user?.handle === person.handle) return null;
  if (!user) {
    return (
      <Link className="button" to={`/register?next=${encodeURIComponent(pathname)}`} aria-label={`Follow ${person.username}`}>
        Follow
      </Link>
    );
  }

  async function toggle() {
    const next = !following;
    setFollowing(next);
    setBusy(true);
    setProblem("");
    try {
      const now = await api<Connection>(`/people/${encodeURIComponent(person.handle)}/follow`, { method: next ? "PUT" : "DELETE" });
      onChange?.(now);
    } catch (error) {
      setFollowing(!next);
      setProblem(errorText(error));
    }
    setBusy(false);
  }

  const text = following ? "Following" : followsYou ? "Follow back" : "Follow";
  return (
    <span className="follow">
      <button
        type="button"
        className={following ? "button" : "button button-main"}
        disabled={busy}
        aria-label={`${text} ${person.username}`}
        title={following ? "Tap to unfollow" : undefined}
        onClick={toggle}
      >
        {text}
      </button>
      {problem && <span className="problem" role="alert">{problem}</span>}
    </span>
  );
}

export default FollowButton;
