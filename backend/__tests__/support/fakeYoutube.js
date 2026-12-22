// A stand-in for YouTube, with playlists for the invented albums in fakeItunes.js.
const http = require("http");

const video = (id, title, channel, length, more = {}) => ({ id, title, channel, length, embeddable: true, privacy: "public", ...more });
const MONSOON = ["Static:92", "Platform 4:231", "Wet Wool:204", "Chai at 2 a.m.:268", "Signal Lost:187", "Rooftops:312", "Umbrella Song:176", "Last Local:355"];

const state = { calls: [], fail: null, videos: new Map(), playlists: {}, results: [] };

function reset() {
  state.calls.length = 0;
  state.fail = null;
  const album = MONSOON.map((song, i) => {
    const [name, length] = song.split(":");
    return video(`song${i}`, `The Late Locals - ${name} (Official Audio)`, "The Late Locals - Topic", `PT${Math.floor(length / 60)}M${length % 60}S`);
  });
  // The artist's own video for one song is cut short, which is fine.
  album[5].length = "PT2M30S";
  const covers = MONSOON.map((song, i) => video(`cover${i}`, `${song.split(":")[0]} (cover)`, "Someone at home", "PT3M0S"));
  state.videos = new Map([...album, ...covers, video("extra", "The Late Locals interview", "The Late Locals", "PT40M")].map((v) => [v.id, v]));
  state.playlists = {
    PLcovers: covers.map((v) => v.id),
    PLalbum: ["extra", ...album.map((v) => v.id).reverse()],
    PLsome: ["song0", "song1"],
  };
  // The right one comes last, as YouTube often has it.
  state.results = [["PLother1", "Rain songs"], ["PLother2", "Best of The Late Locals"], ["PLcovers", "Monsoon Radio covers"], ["PLsome", "Monsoon Radio"], ["PLgone", "Monsoon Radio (Deleted)"], ["PLalbum", "The Late Locals - Monsoon Radio (Full Album)"]];
}

function answer(method, q) {
  if (method === "search") return state.results.map(([playlistId, title]) => ({ id: { playlistId }, snippet: { title } }));
  if (method === "playlistItems") return state.playlists[q.playlistId]?.map((videoId) => ({ contentDetails: { videoId } })) ?? null;
  return q.id.split(",").flatMap((id) => {
    const v = state.videos.get(id);
    return v ? [{ id, snippet: { title: v.title, channelTitle: v.channel }, contentDetails: { duration: v.length }, status: { embeddable: v.embeddable, privacyStatus: v.privacy } }] : [];
  });
}

function startFakeYoutube(port = 0) {
  reset();
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    const method = url.pathname.slice(1);
    state.calls.push(method);
    res.setHeader("Content-Type", "application/json");
    const refuse = (status, reason) => res.writeHead(status).end(JSON.stringify({ error: { errors: [{ reason }] } }));
    if (req.headers["x-goog-api-key"] !== "test-key") return refuse(400, "keyInvalid");
    if (state.fail) return refuse(403, state.fail);
    const items = answer(method, Object.fromEntries(url.searchParams));
    return items ? res.end(JSON.stringify({ items })) : refuse(404, "playlistNotFound");
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, state, reset, url: `http://localhost:${server.address().port}` })));
}

module.exports = { startFakeYoutube };
