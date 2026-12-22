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
const ENOUGH_SONGS = 0.7;

const OTHER_VERSIONS = /\b(cover|karaoke|instrumental|reaction|remix|slowed|sped up|nightcore|8d|tutorial|lesson|live)\b/i;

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

const spaced = (text) => ` ${wordsOf(text).join(" ")} `;
// "Sadda Haq (feat. Someone)" is "Sadda Haq" to whoever uploads it.
const songName = (name) => name.replace(/\s*[([].*$/, "").replace(/ - .*$/, "") || name;

/** The video for each song, in album order, or null where there is none. */
function matchSongs(album, videos) {
  const artists = album.artistName.split(/,|&/).map(spaced);
  const left = new Set(videos);
  return album.tracks.map((track) => {
    const name = spaced(songName(track.name));
    const length = track.durationMs / 1000;
    const isOfficial = (video) => / - Topic$|VEVO$/i.test(video.channel) || artists.some((artist) => spaced(video.channel).includes(artist));
    const lengthGap = (video) => Math.abs(video.seconds - length);
    const [best] = [...left]
      .filter((video) => spaced(video.title).includes(name) && (OTHER_VERSIONS.test(track.name) || !OTHER_VERSIONS.test(video.title)))
      // The artist's own video can be cut shorter. Anyone else's has to be as long as the song.
      .filter((video) => isOfficial(video) || !length || lengthGap(video) <= Math.max(15, length * 0.12))
      .sort((a, b) => lengthGap(a) - lengthGap(b));
    if (best) left.delete(best);
    return best || null;
  });
}

async function videosIn(playlistId) {
  const items = await call("playlistItems", { part: "contentDetails", playlistId, maxResults: 50 });
  return items.map((item) => item.contentDetails.videoId);
}

async function findVideos(album, knownPlaylist) {
  const enough = Math.max(1, Math.ceil(album.tracks.length * ENOUGH_SONGS));
  let best = [];
  const tryPlaylist = async (playlistId) => {
    const ids = await videosIn(playlistId);
    if (ids.length < enough) return;
    const found = matchSongs(album, [...(await playable(ids)).values()]).filter(Boolean);
    if (found.length > best.length) best = found;
  };

  if (knownPlaylist) await tryPlaylist(knownPlaylist);
  if (best.length < enough) {
    const words = `${spokenName(album.name)} ${album.artistName} full album`;
    const results = await call("search", { part: "id", type: "playlist", q: words, maxResults: 10 });
    for (const { id } of results.slice(0, PLAYLISTS_TO_TRY)) {
      await tryPlaylist(id.playlistId);
      if (best.length === album.tracks.length) break;
    }
  }
  return best.length >= enough ? best.map((video) => video.id) : [];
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
    { $set: { videos, checkedAt: new Date() } },
    { upsert: true, returnDocument: "after" }
  );
}

/** The album's songs on YouTube, or an empty list if it is not there. */
async function albumOnYoutube(album, knownPlaylist) {
  if (!isOn()) throw new HttpError(404, "YouTube is not set up here");
  if (!album.tracks.length) return [];
  const saved = await YoutubeAlbum.findOne({ albumId: album.albumId });
  if (saved && Date.now() - saved.checkedAt < CHECK_AGAIN) return saved.videos;

  if (!looking.has(album.albumId)) looking.set(album.albumId, look(album, saved, knownPlaylist).finally(() => looking.delete(album.albumId)));
  return (await looking.get(album.albumId)).videos;
}

module.exports = { albumOnYoutube, isOn };
