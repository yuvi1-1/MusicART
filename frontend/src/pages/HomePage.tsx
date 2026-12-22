import { useState } from "react";
import { Link } from "react-router-dom";
import MoodPrint from "../components/MoodPrint";
import PeopleList from "../components/PeopleList";
import PrintCanvas from "../components/PrintCanvas";
import PrintWall from "../components/PrintWall";
import SearchForm from "../components/SearchForm";
import { useApi } from "../lib/api";
import { DUET, FORM_SAMPLES, HERO, YEAR } from "../lib/samples";
import { useUser } from "../lib/session";
import { FORMS, formFor, useTitle, yearInReview } from "../lib/words";
import type { ClubSummary, FoundPerson, Print } from "../types";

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

/** What prints add up to, for people who are new here. */
function BiggerPrints() {
  return (
    <section className="bigger">
      <figure>
        <PrintCanvas art={YEAR} label="Sample year. Seventeen albums, one ring each." />
        <figcaption>
          <h2>Your year, in one print</h2>
          <p>Every album you hear becomes a ring, from January at the centre to December at the edge.</p>
        </figcaption>
      </figure>
      <figure>
        <PrintCanvas art={DUET} label="Sample duet. Two people, one half each." />
        <figcaption>
          <h2>A duet with a friend</h2>
          <p>Two people, one print. See what you agree on, what you would fight about, and what to play each other next.</p>
        </figcaption>
      </figure>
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

function Suggestions() {
  const { data } = useApi<{ people: FoundPerson[] }>("/people/suggested");
  if (!data?.people.length) return null;
  return (
    <section>
      <h2>People to follow</h2>
      <PeopleList people={data.people} />
    </section>
  );
}

/** The newest prints, by people you follow or by everyone. */
function FreshPrints({ isSignedIn }: { isSignedIn: boolean }) {
  const [picked, setPicked] = useState<"followed" | "everyone">();
  const everyone = useApi<{ prints: Print[] }>("/prints/recent");
  const followed = useApi<{ prints: Print[]; following: number }>(isSignedIn ? "/prints/following" : null);
  if (everyone.loading || followed.loading) return null;

  const followsPeople = Boolean(followed.data?.following);
  const showing = followsPeople ? (picked ?? (followed.data!.prints.length ? "followed" : "everyone")) : "everyone";
  const prints = (showing === "followed" ? followed : everyone).data?.prints ?? [];
  if (!prints.length && !followsPeople) return null;

  return (
    <section>
      <h2>Fresh prints</h2>
      {followsPeople && (
        <div className="arrange arrange-inside" role="group" aria-label="Show prints by">
          <button type="button" aria-pressed={showing === "followed"} onClick={() => setPicked("followed")}>People you follow</button>
          <button type="button" aria-pressed={showing === "everyone"} onClick={() => setPicked("everyone")}>Everyone</button>
        </div>
      )}
      {prints.length > 0 ? <PrintWall prints={prints} caption="both" /> : <p>Nothing here yet.</p>}
    </section>
  );
}

function HomePage() {
  const user = useUser();
  const year = yearInReview();
  useTitle();

  return (
    <>
      {user ? (
        <section className="again">
          <h1>What did you hear today?</h1>
          <SearchForm large />
          {year && <p>Your {year} is one print too. <Link to={`/@${user.handle}/${year}`}>See your year</Link></p>}
          <ClubNews />
        </section>
      ) : (
        <Welcome />
      )}
      {user && <Suggestions key={user.handle} />}
      <FreshPrints key={user?.handle} isSignedIn={Boolean(user)} />
      {!user && <HowToRead />}
      {!user && <BiggerPrints />}
    </>
  );
}

export default HomePage;
