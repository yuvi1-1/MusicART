const axios = require("axios");
const { rankAlbums } = require("./rankAlbums");

// Apple's search allows about 20 calls a minute for the whole server.
// We stop just short of that instead of getting blocked.
const CALLS_PER_MINUTE = 18;
const recentCalls = [];

class BusyError extends Error {}

const baseUrl = () => process.env.ITUNES_API_URL || "https://itunes.apple.com";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function takeTurn(wait) {
  for (;;) {
    const now = Date.now();
    while (recentCalls.length && now - recentCalls[0] > 60_000) recentCalls.shift();
    if (recentCalls.length < CALLS_PER_MINUTE) {
      recentCalls.push(now);
      return;
    }
    if (!wait) throw new BusyError("Apple's search limit reached");
    await sleep(60_000 - (now - recentCalls[0]) + 50);
  }
}

async function call(path, params, { wait = false } = {}) {
  await takeTurn(wait);
  try {
    const response = await axios.get(`${baseUrl()}${path}`, {
      params: { ...params, country: process.env.ITUNES_COUNTRY || "US" },
      timeout: 10_000,
    });
    return response.data.results || [];
  } catch (error) {
    if ([403, 429].includes(error.response?.status)) throw new BusyError("Apple is limiting requests");
    throw error;
  }
}

function toAlbum(item) {
  return {
    albumId: String(item.collectionId),
    name: item.collectionName,
    artistName: item.artistName,
    artistId: item.artistId ? String(item.artistId) : "",
    artworkUrl: item.artworkUrl100?.replace("100x100", "600x600") || "",
    genre: item.primaryGenreName || "",
    releaseDate: item.releaseDate,
    albumUrl: item.collectionViewUrl || "",
  };
}

/** The album a song is on. On a compilation the song's artist is not the album's. */
const albumOfSong = (song) =>
  toAlbum({
    ...song,
    artistName: song.collectionArtistName || song.artistName,
    artistId: song.collectionArtistName ? song.collectionArtistId : song.artistId,
  });

/**
 * Apple's album search leaves out some well-known albums, even when you type
 * the exact name. Its song search still finds their songs, so we ask for both
 * and add the albums those songs are on.
 */
async function searchAlbums(term) {
  const [albums, songs] = await Promise.allSettled([
    call("/search", { term, media: "music", entity: "album", limit: 30 }),
    call("/search", { term, media: "music", entity: "song", limit: 100 }),
  ]);
  if (albums.status === "rejected" && songs.status === "rejected") throw albums.reason;

  const usable = (item) => item.collectionId && item.collectionName;
  return rankAlbums(term, [
    (albums.value || []).filter(usable).map(toAlbum),
    (songs.value || []).filter(usable).map(albumOfSong),
  ]).slice(0, 24);
}

/** The album with its tracks in playing order, or null if Apple has no such album. */
async function lookupAlbum(albumId, options) {
  const results = await call("/lookup", { id: albumId, entity: "song", limit: 200 }, options);
  const album = results.find((item) => item.wrapperType === "collection");
  if (!album) return null;

  const tracks = results
    .filter((item) => item.wrapperType === "track" && item.kind === "song")
    .sort((a, b) => (a.discNumber || 1) - (b.discNumber || 1) || a.trackNumber - b.trackNumber)
    .map((item) => ({
      id: String(item.trackId),
      name: item.trackName,
      durationMs: item.trackTimeMillis || 0,
      previewUrl: item.previewUrl || "",
    }));

  return { ...toAlbum(album), tracks };
}

/** An artist and everything of theirs that Apple sells, or null. */
async function lookupArtist(artistId) {
  const results = await call("/lookup", { id: artistId, entity: "album", limit: 200 });
  const artist = results.find((item) => item.wrapperType === "artist");
  if (!artist) return null;
  return {
    name: artist.artistName,
    genre: artist.primaryGenreName || "",
    appleUrl: artist.artistLinkUrl || "",
    albums: results
      // Apple adds albums the artist only appears on.
      .filter((item) => item.wrapperType === "collection" && item.collectionName && String(item.artistId) === artistId)
      .map(toAlbum)
      .map(({ albumId, name, artworkUrl, releaseDate }) => ({ albumId, name, artworkUrl, releaseDate })),
  };
}

module.exports = { searchAlbums, lookupAlbum, lookupArtist, BusyError, resetLimit: () => (recentCalls.length = 0) };
