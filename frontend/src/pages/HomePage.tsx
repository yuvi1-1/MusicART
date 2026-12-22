import { useState } from "react";
import { Link } from "react-router-dom";
import MoodPrint from "../components/MoodPrint";
import PrintCanvas from "../components/PrintCanvas";
import PrintWall from "../components/PrintWall";
import SearchForm from "../components/SearchForm";
import { useApi } from "../lib/api";
import { FORM_SAMPLES, HERO } from "../lib/samples";
import { useUser } from "../lib/session";
import { FORMS, formFor, useTitle } from "../lib/words";
import type { ClubSummary, Print } from "../types";

function Welcome() {
  const [art, setArt] = useState(HERO.art);

  return (
    <section className="hero">
      <div className="hero-words">
        <h1>Every album you hear, drawn.</h1>
        <p>
          Log an album and MusicART draws it from its songs, its cover colours and how it felt to you. Hang the prints in a
          gallery of your own.
        </p>
        <SearchForm large />
        <p className="hint">Make your first prints without an account.</p>
      </div>
      <div className="hero-print">
        <MoodPrint
          art={art}
          label={`Sample print. ${formFor(art).one}, ${formFor(art).mood}.`}
          onMood={(energy, light) => setArt((now) => ({ ...now, energy, light }))}
          drawOn
          scrollPast
        />
        <p className="placard" aria-live="polite">
          <b>{formFor(art).one}</b>
          <span>For a listen that felt {formFor(art).mood}. Tap or drag on the print to change it.</span>
        </p>
      </div>
    </section>
  );
}

function HowToRead() {
  return (
    <section className="read">
      <h2>How to read a print</h2>
      <ul className="forms">
        {(["tide", "ring", "storm", "bloom"] as const).map((form) => (
          <li key={form}>
            <PrintCanvas art={FORM_SAMPLES[form].art} label={`Sample ${FORMS[form].one}`} />
            <b>{FORMS[form].one}</b>
            <span>Felt {FORMS[form].mood}</span>
          </li>
        ))}
      </ul>
      <dl className="legend">
        <div><dt>Each band is a song</dt><dd>Longer songs make wider bands, from the first track to the last.</dd></div>
        <div><dt>The bright band is your favourite</dt><dd>One song stands out in the cover’s strongest colour.</dd></div>
        <div><dt>The gap is your rating</dt><dd>Five stars finishes the drawing. Anything less leaves some of it undrawn.</dd></div>
      </dl>
    </section>
  );
}

/** What the person's clubs are waiting for, or how to start one. */
function ClubNews() {
  const { data } = useApi<{ clubs: ClubSummary[] }>("/clubs");
  if (!data) return null;
  if (data.clubs.length === 0) {
    return (
      <p>
        Hear one album a week with friends, and see each other’s prints when everyone is done. <Link to="/clubs">Start a club</Link>
      </p>
    );
  }
  return (
    <ul className="club-news">
      {data.clubs.filter((club) => club.round?.isOpen && !club.iAmDone).map((club) => (
        <li key={club.id}>
          <Link to={`/club/${club.id}`}>{club.name}</Link> is hearing {club.round!.albumName}, and waiting for your print.
        </li>
      ))}
    </ul>
  );
}

function HomePage() {
  const user = useUser();
  const { data } = useApi<{ prints: Print[] }>("/prints/recent");
  useTitle();

  return (
    <>
      {user ? (
        <section className="again">
          <h1>What did you hear today?</h1>
          <SearchForm large />
          <ClubNews />
        </section>
      ) : (
        <Welcome />
      )}
      {data && data.prints.length > 0 && (
        <section>
          <h2>Fresh prints</h2>
          <PrintWall prints={data.prints} caption="both" />
        </section>
      )}
      {!user && <HowToRead />}
    </>
  );
}

export default HomePage;
