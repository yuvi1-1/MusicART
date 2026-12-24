import { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AlbumSearch from "../components/AlbumSearch";
import MoodPrint from "../components/MoodPrint";
import { LoadFailed, Loading } from "../components/Notice";
import ShareActions from "../components/ShareActions";
import { api, errorText, useApi } from "../lib/api";
import { FOUR, saveFour, setFourDraft, useFourDraft } from "../lib/four";
import { plainArt } from "../lib/plainArt";
import { useUser } from "../lib/session";
import { fourPoster } from "../lib/share";
import { formFor, shortCredit, shortName, useTitle } from "../lib/words";
import type { Album, Pick } from "../types";

// Each place starts in a different mood, so four new prints never look alike.
const MOODS = [{ energy: 0.2, light: 0.8 }, { energy: 0.8, light: 0.8 }, { energy: 0.82, light: 0.2 }, { energy: 0.2, light: 0.2 }];
const PLACES = ["first", "second", "third", "last"];

/** Pick four albums and get one picture. Works without an account. */
function FourPage() {
  const user = useUser();
  const navigate = useNavigate();
  const draft = useFourDraft();
  const saved = useApi<{ four: Pick[] }>(user && !draft ? "/auth/me/four" : null);
  const [problem, setProblem] = useState("");
  const top = useRef<HTMLHeadingElement>(null);
  const picks = useMemo(() => draft ?? saved.data?.four ?? [], [draft, saved.data]);
  useTitle("Which four albums are you?");

  if (saved.loading) return <Loading what="your four" />;
  if (saved.error) return <LoadFailed message={saved.error.message} onRetry={saved.reload} />;

  async function add(albumId: string) {
    const { album } = await api<{ album: Album }>(`/music/albums/${albumId}`);
    if (!album.tracks.length) throw new Error("Apple has no track list for this one, so it cannot be drawn. Try another version.");
    const used = picks.map((pick) => formFor(pick.art).one);
    const art = MOODS.map((mood) => plainArt(album, mood)).find((option) => !used.includes(formFor(option).one)) ?? plainArt(album);
    setFourDraft([...picks, { albumId: album.albumId, albumName: album.name, artistName: album.artistName, art }]);
    top.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  const change = (albumId: string, mood: { energy: number; light: number }) =>
    setFourDraft(picks.map((pick) => (pick.albumId === albumId ? { ...pick, art: { ...pick.art, ...mood } } : pick)));

  async function hang() {
    setProblem("");
    try {
      await saveFour(picks);
      navigate(`/@${user!.handle}`);
    } catch (error) {
      setProblem(errorText(error));
    }
  }

  const isFull = picks.length === FOUR;
  return (
    <>
      <section className="again four-page">
        <h1 ref={top}>Which four albums are you?</h1>
        <p className="lead">
          {isFull
            ? "Tap or drag on a print to change how that album feels: up is wilder, right is lighter."
            : "Pick your four favourites. Each one is drawn from its songs and its cover, and together they make one picture to share."}
        </p>
        <ul className={isFull ? "four" : "four is-picking"}>
          {PLACES.map((place, i) => {
            const pick = picks[i];
            if (!pick) {
              return <li key={place}><div className={i === picks.length ? "four-gap is-next" : "four-gap"}>Your {place}</div></li>;
            }
            return (
              <li key={pick.albumId}>
                <MoodPrint
                  art={pick.art}
                  label={`${pick.albumName} by ${pick.artistName}. ${formFor(pick.art).mood}.`}
                  onMood={(energy, light) => change(pick.albumId, { energy, light })}
                  drawOn
                  scrollPast
                />
                <span className="wall-caption">
                  <b>{shortName(pick.albumName)}</b>
                  <span>{shortCredit(pick.artistName)}</span>
                  <button type="button" className="link" aria-label={`Remove ${pick.albumName}`} onClick={() => setFourDraft(picks.filter((other) => other !== pick))}>Remove</button>
                </span>
              </li>
            );
          })}
        </ul>
        {isFull && (
          <ShareActions poster={fourPoster(picks, user)} path={user && !draft ? `/@${user.handle}` : "/four"}>
            {user ? (
              draft && <button type="button" className="button" onClick={hang}>Put it on your gallery</button>
            ) : (
              <Link className="button" to="/register">Keep it on a gallery of your own</Link>
            )}
          </ShareActions>
        )}
        {!isFull && user && draft && (
          <div className="actions"><button type="button" className="button" onClick={hang}>{picks.length ? "Save these for now" : "Take my four down"}</button></div>
        )}
        {problem && <p className="problem" role="alert">{problem}</p>}
      </section>
      {!isFull && (
        <section className="again four-search">
          <h2>Pick your {PLACES[picks.length]}</h2>
          <AlbumSearch label="Search for a favourite album" button="Pick this" taken={picks.map((pick) => pick.albumId)} takenText="Picked" closes onPick={(album) => add(album.albumId)} />
        </section>
      )}
    </>
  );
}

export default FourPage;
