import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api, errorText } from "../lib/api";
import { useUser } from "../lib/session";
import { plural } from "../lib/words";
import type { Print } from "../types";

const HEART = "M12 20.6 10.7 19.400C5.600 14.800 2.300 11.800 2.300 8.100 2.300 5.100 4.700 2.800 7.600 2.800c1.700 0 3.300.8 4.400 2 1.100-1.200 2.700-2 4.400-2 2.900 0 5.300 2.300 5.300 5.300 0 3.700-3.300 6.700-8.400 11.300z";

function Heart({ filled }: { filled: boolean }) {
  return <svg className={filled ? "heart is-filled" : "heart"} viewBox="0 0 24 24" aria-hidden="true"><path d={HEART} /></svg>;
}

function LikeButton({ print }: { print: Print }) {
  const user = useUser();
  const { pathname } = useLocation();
  const [now, setNow] = useState({ likes: print.likes ?? 0, iLike: print.iLike ?? false });
  const [problem, setProblem] = useState("");
  const count = now.likes > 0 ? now.likes.toLocaleString() : "Like";
  const label = `Like this print. ${plural(now.likes, "like")}`;

  if (!user) {
    return <Link className="button like" to={`/register?next=${encodeURIComponent(pathname)}`} aria-label={label}><Heart filled={false} />{count}</Link>;
  }

  async function toggle() {
    const before = now;
    const iLike = !now.iLike;
    setNow({ iLike, likes: now.likes + (iLike ? 1 : -1) });
    setProblem("");
    try {
      const { likes, iLike: saved } = await api<{ likes: number; iLike: boolean }>(`/prints/${print.id}/like`, { method: iLike ? "PUT" : "DELETE" });
      setNow({ likes, iLike: saved });
    } catch (error) {
      setNow(before);
      setProblem(errorText(error));
    }
  }

  return (
    <>
      <button type="button" className="button like" aria-pressed={now.iLike} aria-label={label} onClick={toggle}><Heart filled={now.iLike} />{count}</button>
      {problem && <span className="problem" role="alert">{problem}</span>}
    </>
  );
}

export default LikeButton;
