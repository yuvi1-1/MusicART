const axios = require("axios");
const YoutubeAlbum = require("../models/YoutubeAlbum");
const { wordsOf, spokenName } = require("./names");
const { HttpError } = require("../middleware/errors");

// Finds a whole album on YouTube. A free key allows 100 searches a day, so we
// only look when someone asks to play an album there.
// https://developers.google.com/youtube/v3/determine_quota_cost

const DAY = 24 * 60 * 60 * 1000;
// Checking known videos again is cheap and saves a search, so do it well
// before the database has to delete them.
const CHECK_AGAIN = 20 * DAY;
const PLAYLISTS_TO_TRY = 4;
// With fewer of its songs than this, it is not really the album.
const ENOUGH_SONGS = 0.6;

// Raise this when the matching changes, and albums we could not find are looked
// up again. Songs that were found stay.
const MATCH_VERSION = 4;

const OTHER_VERSIONS = /\b(cover|karaoke|reaction|remix|slowed|sped up|nightcore|8d|tutorial|lesson|live)\b/i;

const isOn = () => Boolean(process.env.YOUTUBE_API_KEY);

async function call(method, params) {
  try {
    const { data } = await axios.get(`${process.env.YOUTUBE_API_URL || "https://www.googleapis.com/youtube/v3"}/${method}`, {
      params,
      // In a header, the key cannot end up in anyone's log of addresses.
      headers: { "X-Goog-Api-Key": process.env.YOUTUBE_API_KEY },
      timeout: 8_000,
    });
    return data.items || [];
  } catch (error) {
    const reason = error.response?.data?.error?.errors?.[0]?.reason || error.message;
    // A playlist that was deleted or made private is just not a match.
    if (method === "playlistItems" && error.response?.status === 404) return [];
    console.error(`YouTube ${method} failed:`, reason);
    if (/quota|rateLimit/i.test(reason)) throw new HttpError(503, "MusicART has used up today’s YouTube searches. Try again tomorrow.");
    throw new HttpError(502, "Could not reach YouTube. Try again in a minute.");
  }
}

/** "PT4M17S" as seconds. */
function seconds(text) {
  const [, h, m, s] = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(text || "") || [];
  return Number(h || 0) * 3600 + Number(m || 0) * 60 + Number(s || 0);
}

/** The videos that anyone can play inside MusicART. */
async function playable(ids) {
  const found = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    const videos = await call("videos", { part: "snippet,contentDetails,status", id: ids.slice(i, i + 50).join(","), maxResults: 50 });
    for (const { id, snippet, contentDetails, status } of videos) {
      if (!status.embeddable || status.privacyStatus !== "public") continue;
      found.set(id, { id, title: snippet.title, channel: snippet.channelTitle, seconds: seconds(contentDetails.duration) });
    }
  }
  return found;
}

/**
 * The words of a title by how they sound. The same Hindi song is spelled
 * "Katiya Karun" and "Katiya Karoon", "Saadda Haq" and "Sadda Haq".
 */
const sounds = (text) =>
  ` ${wordsOf(text)
    .map((word) => word.replace(/ee/g, "i").replace(/oo/g, "u").replace(/ei/g, "ai").replace(/ey$/, "e").replace(/w/g, "v").replace(/(.)\1+/g, "$1"))
    .join(" ")} `;

// "Sadda Haq (feat. Someone)" is "Sadda Haq" to whoever uploads it.
const songName = (name) => name.replace(/\s*[([].*$/, "").replace(/ - .*$/, "") || name;

/** The video for each song, in album order, or null where there is none. */
function matchSongs(album, videos) {
  const albumName = sounds(spokenName(album.name));
  const artists = album.artistName.split(/,|&/).map(sounds);
  const left = new Set(videos);

  // Many songs share a name, so a video also has to come from the artist or
  // name the album or artist, and be about as long as the song.
  const evidence = (video, track, name) => {
    const title = sounds(video.title);
    if (!title.includes(name)) return 0;
    if (OTHER_VERSIONS.test(video.title) && !OTHER_VERSIONS.test(track.name)) return 0;
    const isOfficial = / - Topic$|VEVO$/i.test(video.channel) || artists.some((artist) => sounds(video.channel).includes(artist));
    const length = track.durationMs / 1000;
    const gap = Math.abs(video.seconds - length);
    // An artist's own video is often cut short, but an hour-long loop is not the song.
    if (length && gap > length * (isOfficial ? 0.65 : 0.5)) return 0;

    const saysWhose = title.replace(name, " ").includes(albumName) || artists.some((artist) => title.includes(artist));
    const isAsLong = !length || gap <= Math.max(15, length * 0.12);
    const isInstrumental = /\binstrumental\b/i.test(video.title) && !/\binstrumental\b/i.test(track.name);
    return (isOfficial ? 2 : 0) + (saysWhose ? 2 : 0) + (isAsLong ? 1 : 0) - (isInstrumental ? 1 : 0);
  };

  return album.tracks.map((track) => {
    const name = sounds(songName(track.name));
    const [best] = [...left]
      .map((video) => ({ video, score: evidence(video, track, name), gap: Math.abs(video.seconds - track.durationMs / 1000) }))
      .filter(({ score }) => score >= 2)
      .sort((x, y) => y.score - x.score || x.gap - y.gap);
    if (best) left.delete(best.video);
    return best?.video || null;
  });
}

async function videosIn(playlistId) {
  const items = await call("playlistItems", { part: "contentDetails", playlistId, maxResults: 50 });
  return items.map((item) => item.contentDetails.videoId);
}

/** Film albums can credit a dozen artists, and searching for all of them finds nothing. */
function searchWords(album) {
  const artist = album.artistName.length > 40 ? album.artistName.split(/,|&/)[0].trim() : album.artistName;
  return `${spokenName(album.name).trim()} ${artist} full album`;
}

async function findVideos(album, knownPlaylist) {
  const enough = Math.max(1, Math.ceil(album.tracks.length * ENOUGH_SONGS));
  const seen = new Map();
  let songs = [];
  // People leave songs out of their playlists, so put several together.
  const add = async (playlistId) => {
    const fresh = (await videosIn(playlistId)).filter((id) => !seen.has(id));
    for (const [id, video] of await playable(fresh)) seen.set(id, video);
    songs = matchSongs(album, [...seen.values()]).filter(Boolean);
  };

  if (knownPlaylist) await add(knownPlaylist);
  if (songs.length < enough) {
    const results = await call("search", { part: "snippet", type: "playlist", q: searchWords(album), maxResults: 25 });
    // YouTube mixes in other albums by the same artist, so start with playlists that name this one.
    const namesAlbum = ({ snippet }) => sounds(snippet.title).includes(sounds(spokenName(album.name)));
    results.sort((a, b) => namesAlbum(b) - namesAlbum(a));
    for (const { id } of results.slice(0, PLAYLISTS_TO_TRY)) {
      await add(id.playlistId);
      if (songs.length === album.tracks.length) break;
    }
  }
  return songs.length >= enough ? songs.map((video) => video.id) : [];
}

const looking = new Map();

async function look(album, saved, knownPlaylist) {
  let videos = [];
  if (saved?.videos.length) {
    const still = await playable(saved.videos);
    videos = saved.videos.filter((id) => still.has(id));
  }
  if (videos.length < album.tracks.length * ENOUGH_SONGS) videos = await findVideos(album, knownPlaylist);
  return YoutubeAlbum.findOneAndUpdate(
    { albumId: album.albumId },
    { $set: { videos, checkedAt: new Date(), version: MATCH_VERSION } },
    { upsert: true, returnDocument: "after" }
  );
}

/** The album's songs on YouTube, or an empty list if it is not there. */
async function albumOnYoutube(album, knownPlaylist) {
  if (!isOn()) throw new HttpError(404, "YouTube is not set up here");
  if (!album.tracks.length) return [];
  const saved = await YoutubeAlbum.findOne({ albumId: album.albumId });
  const isUseful = saved && (saved.videos.length > 0 || saved.version === MATCH_VERSION);
  if (isUseful && Date.now() - saved.checkedAt < CHECK_AGAIN) return saved.videos;

  if (!looking.has(album.albumId)) looking.set(album.albumId, look(album, saved, knownPlaylist).finally(() => looking.delete(album.albumId)));
  return (await looking.get(album.albumId)).videos;
}

module.exports = { albumOnYoutube, matchSongs, searchWords, isOn };
