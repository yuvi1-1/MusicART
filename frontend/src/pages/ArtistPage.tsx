import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import BigTitle from "../components/BigTitle";
import { AppLinks } from "../components/ListenOn";
import { LoadFailed, Loading, Notice, PartFailed } from "../components/Notice";
import PrintWall from "../components/PrintWall";
import SleeveNotes from "../components/SleeveNotes";
import { useApi } from "../lib/api";
import { useRoom } from "../lib/room";
import { plural, shortName, splitName, useTitle } from "../lib/words";
import type { ArtistAlbum, ArtistDetails, ArtistStory, Photo } from "../types";

const AT_FIRST = 12;

function Portrait({ photo, name }: { photo: Photo; name: string }) {
  return (
    <figure className="portrait">
      <img src={photo.url} alt={name} width={photo.width} height={photo.height} />
      <figcaption>
        Photo: <a href={photo.page} target="_blank" rel="noreferrer">{photo.credit}</a>,{" "}
        {photo.licenseUrl ? <a href={photo.licenseUrl} target="_blank" rel="noreferrer">{photo.license}</a> : photo.license}
      </figcaption>
    </figure>
  );
}

function Records({ title, albums }: { title: string; albums: ArtistAlbum[] }) {
  const [showsAll, setShowsAll] = useState(false);
  if (!albums.length) return null;
  return (
    <section>
      <h2>{title}</h2>
      <ul className="albums albums-inside">
        {(showsAll ? albums : albums.slice(0, AT_FIRST)).map((album) => (
          <li key={album.albumId}>
            <Link to={`/album/${album.albumId}`}>
              <img src={album.artworkUrl} alt="" width="300" height="300" loading="lazy" />
              <b>{shortName(splitName(album.name)[0])}</b>
              <span>
                {album.releaseDate && new Date(album.releaseDate).getUTCFullYear()}
                {album.averageRating !== null && `, ${album.averageRating} stars from ${plural(album.printCount, "print")}`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {!showsAll && albums.length > AT_FIRST && (
        <button type="button" className="button below-wall" onClick={() => setShowsAll(true)}>Show all {albums.length}</button>
      )}
    </section>
  );
}

function ArtistPage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useApi<ArtistDetails>(`/music/artists/${id}`);
  const about = useApi<{ story: ArtistStory | null }>(data ? `/music/artists/${id}/story` : null);
  useRoom(data?.artist.palette);
  useTitle(data?.artist.name);

  if (loading) return <Loading what="artist" />;
  if (!data) {
    if (error?.status === 404) {
      return <Notice title="That artist is not in the catalogue"><Link className="button" to="/search">Search for another</Link></Notice>;
    }
    return <LoadFailed message={error?.message ?? ""} onRetry={reload} />;
  }

  const { artist, albums, prints } = data;
  const story = about.data?.story;
  const isSmall = (album: ArtistAlbum) => / - (Single|EP)$/i.test(album.name);
  const records = albums.filter((album) => !isSmall(album));
  const years = records.flatMap((album) => (album.releaseDate ? [new Date(album.releaseDate).getUTCFullYear()] : []));
  return (
    <>
      <header className={story?.photo ? "artist-head" : "artist-head artist-head-plain"}>
        <BigTitle title={artist.name} />
        {story?.photo && <Portrait photo={story.photo} name={artist.name} />}
        <div className="record-words">
          <p className="album-artist">{artist.genre}</p>
          {years.length > 0 && (
            <p>
              {plural(records.length, "album")}, {Math.min(...years) === Math.max(...years) ? years[0] : `${Math.min(...years)} to ${Math.max(...years)}`}
            </p>
          )}
          <AppLinks label="Hear them in your app" linkTo={(app) => (app.id === "apple" && artist.appleUrl ? artist.appleUrl : app.artist(artist.name))} />
          {story?.website && <p><a href={story.website} target="_blank" rel="noreferrer">Official website</a></p>}
        </div>
      </header>

      {about.loading && <Loading what="story" />}
      {about.error && <PartFailed message={about.error.message} onRetry={about.reload} />}
      {story && <SleeveNotes title="The story" story={story} />}

      <Records key={`${id}-albums`} title="Every album" albums={records} />
      <Records key={`${id}-singles`} title="Singles and EPs" albums={albums.filter(isSmall)} />

      {prints.length > 0 && (
        <div className="neutral">
          <section>
            <h2>How people heard them</h2>
            <PrintWall prints={prints} caption="both" />
          </section>
        </div>
      )}
    </>
  );
}

export default ArtistPage;
