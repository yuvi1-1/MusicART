import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import FourSheet from "../components/FourSheet";
import MoodPrint from "../components/MoodPrint";
import PeopleList from "../components/PeopleList";
import PrintCanvas from "../components/PrintCanvas";
import PrintWall from "../components/PrintWall";
import SearchForm from "../components/SearchForm";
import { ListCards } from "../components/Shelf";
import { useApi } from "../lib/api";
import { useRoom } from "../lib/room";
import { DUET, FORM_SAMPLES, HERO, YEAR } from "../lib/samples";
import { useUser } from "../lib/session";
import { FORMS, formFor, useTitle, yearInReview } from "../lib/words";
import type { AlbumList, Art, ClubSummary, FeaturedAlbum, FoundPerson, Print } from "../types";

const DAY = Math.floor(Date.now() / 86_400_000);

/** Today's record for the front page, and the others to pick from. */
function useRecords() {
  const { data, loading } = useApi<{ albums: FeaturedAlbum[] }>("/music/featured");
  const [picked, setPicked] = useState<string>();
  const albums = data?.albums ?? [];
  const album = albums.find((other) => other.albumId === picked) ?? albums[DAY % (albums.length || 1)];
  return { albums, album, loading, pick: setPicked };
}

function artFor(album?: FeaturedAlbum): Art {
  if (!album) return HERO.art;
  return { palette: album.palette, bands: album.bands, energy: 0.72, light: 0.8, rating: 5, favouriteTrack: Math.floor(album.bands.length / 2), seed: Number(album.albumId) % 65536 };
}

/** The front page wears one record's colours. Picking another redraws it all. */
function Front({ records, children }: { records: ReturnType<typeof useRecords>; children: ReactNode }) {
  const { albums, album, loading, pick } = records;
  const [mood, setMood] = useState({ energy: 0.72, light: 0.8 });
  const plain = useMemo(() => artFor(album), [album]);
  const art = useMemo(() => ({ ...plain, ...mood }), [plain, mood]);
  useRoom(loading ? undefined : art.palette, true);

  return (
    <section className="front">
      <div className="hero">
        <div className="hero-words">{children}</div>
        <div className="hero-print">
          {!loading && (
            <MoodPrint
              key={album?.albumId}
              art={art}
              label={`${album ? `${album.name} by ${album.artistName}` : "Sample print"}. ${formFor(art).one}, ${formFor(art).mood}.`}
              onMood={(energy, light) => setMood({ energy, light })}
              drawOn
              scrollPast
            />
          )}
          {album && (
            <p className="placard" aria-live="polite">
              <b>{album.name}, {album.artistName}</b>
              <span>Heard as {formFor(art).mood}. Drag on the print to change how it felt.</span>
              <Link to={`/album/${album.albumId}`}>Hear it and read its story</Link>
            </p>
          )}
        </div>
      </div>
      {albums.length > 1 && (
        <div className="crate">
          <h2>Draw another record</h2>
          <ul>
            {albums.map((other) => (
              <li key={other.albumId}>
                <button type="button" aria-pressed={other === album} aria-label={`${other.name} by ${other.artistName}`} onClick={() => pick(other.albumId)}>
                  <img src={other.artworkUrl.replace("600x600", "300x300")} alt="" width="150" height="150" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

const FOUR_MOODS = [[0.2, 0.8], [0.8, 0.8], [0.85, 0.2], [0.2, 0.2]];

/** The quickest thing to make here, and the one people pass on. */
function FourInvite({ albums }: { albums: FeaturedAlbum[] }) {
  const picks = useMemo(
    () => albums.slice(0, 4).map((album, i) => ({
      albumId: album.albumId, albumName: album.name, artistName: album.artistName,
      art: { ...artFor(album), energy: FOUR_MOODS[i][0], light: FOUR_MOODS[i][1], favouriteTrack: null },
    })),
    [albums]
  );
  return (
    <section className="invite">
      <h2>Which four albums are you?</h2>
      <p>Pick four favourites and get one picture to share. It takes a minute, and you do not need an account.</p>
      <Link className="button button-main" to="/four">Pick your four</Link>
      {picks.length === 4 && <FourSheet picks={picks} />}
    </section>
  );
}

function Lists() {
  const { data } = useApi<{ lists: AlbumList[] }>("/lists/recent");
  if (!data?.lists.length) return null;
  return (
    <section>
      <h2>Lists people are making</h2>
      <ListCards lists={data.lists} showOwner />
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
  const records = useRecords();
  useTitle();

  return (
    <>
      <Front records={records}>
        {user ? (
          <>
            <h1>What did you hear today?</h1>
            <SearchForm large />
            {year && <p>Your {year} is one print too. <Link to={`/@${user.handle}/${year}`}>See your year</Link></p>}
            <ClubNews />
          </>
        ) : (
          <>
            <h1>Every album you hear, drawn.</h1>
            <p>
              Hear the songs, read the story, then say how it felt. MusicART draws each album from its songs and its cover, and hangs it in a gallery of
              your own.
            </p>
            <SearchForm large />
            <p className="hint">Make your first prints without an account.</p>
          </>
        )}
      </Front>
      <div className="neutral">
        {!user && <FourInvite albums={records.albums} />}
        {user && <Suggestions key={user.handle} />}
        <FreshPrints key={user?.handle} isSignedIn={Boolean(user)} />
        <Lists />
        {!user && <HowToRead />}
        {!user && <BiggerPrints />}
      </div>
    </>
  );
}

export default HomePage;
