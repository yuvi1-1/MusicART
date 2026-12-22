// A stand-in for Apple's music search with invented albums, so tests are fast,
// repeatable and never use up the real limit. Run it by itself to try the app
// offline:  node __tests__/support/fakeItunes.js
const http = require("http");
const { createCanvas } = require("@napi-rs/canvas");

const ALBUMS = [
  { id: 1001, name: "Monsoon Radio", artist: "The Late Locals", genre: "Indie Pop", year: 2021, colours: ["#12303d", "#3f8f9b", "#f2a541", "#e9f1e4"], tracks: ["Static:92", "Platform 4:231", "Wet Wool:204", "Chai at 2 a.m.:268", "Signal Lost:187", "Rooftops:312", "Umbrella Song:176", "Last Local:355"] },
  { id: 1002, name: "Glass Garden", artist: "Nila Rao", genre: "Ambient", year: 2019, colours: ["#efe9da", "#5b7f5a", "#d6455d", "#2c3f34"], tracks: ["Seed:121", "Greenhouse:244", "Slow Vine:301", "Petal:163", "Condensation:412", "Moth:198", "Prune:149", "Bloom Again:276", "Compost:225", "Dew:96"] },
  { id: 1003, name: "Concrete Summer", artist: "Dry Dock", genre: "Hip-Hop/Rap", year: 2023, colours: ["#1b1420", "#e0533d", "#ffd166", "#6b2737"], tracks: ["Heat Index:178", "No Shade:155", "Flyover:202", "Tar:143", "Siren Season:221", "Brownout:167", "Hydrant:134", "Curfew:240", "Ash Tray:151", "Overpass:196", "Sunburnt:172", "August:288"] },
  { id: 1004, name: "Paper Planets", artist: "Ona Vale", genre: "Electronic", year: 2020, colours: ["#dcd6ee", "#5b57a6", "#ff7a59", "#23214a"], tracks: ["Fold One:334", "Orbit Study:486", "Tape Moon:402", "Small Gravity:298", "Return:561"] },
  { id: 1005, name: "रात की रेल (Original Motion Picture Soundtrack)", artist: "Farhan Dey & Meera Sood", genre: "Bollywood", year: 2018, colours: ["#5d1f34", "#e58f2a", "#f6d9b8", "#1e4e52"], tracks: ["रात की रेल:287", "Dilli Door:312", "Khidki:244", "रात की रेल (Reprise):198", "Station Theme:141", "Subah:265"] },
  { id: 1006, name: "Night Shift", artist: "Halogen Choir", genre: "Alternative", year: 2022, colours: ["#0d0d0d", "#8a8a8a", "#f2f2f2", "#3a3a3a"], tracks: ["Clock In:203", "Vending:188", "Fluorescent:254", "Break Room:171", "4:44:284", "Clock Out:330"] },
  { id: 1007, name: "Marigold Static", artist: "Tara Benegal", genre: "Soul", year: 2024, colours: ["#f0a51f", "#a3195b", "#fff1d6", "#2f5d50"], tracks: ["Garland:214", "Yellow Noise:187", "Temple Street:266", "Interval:98", "Marigold Static:301", "Petals Down:239", "Loudspeaker:222"] },
  { id: 1008, name: "One Long Song", artist: "Mirelle", genre: "Classical", year: 2016, colours: ["#c9dfe6", "#2a6f97", "#0f2e45", "#f4b8a6"], tracks: ["One Long Song:1412"] },
];

// Every artist gets an id from their first album.
const artistIdOf = (album) => 9000 + ALBUMS.findIndex((a) => a.artist === album.artist);

/** A soft three-second tone, a different note for every song. */
function clip(note) {
  const rate = 8000;
  const samples = rate * 3;
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + samples * 2, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) wav.writeInt16LE(Math.round(3000 * Math.sin((i / rate) * Math.PI * 2 * (220 + note * 30))), 44 + i * 2);
  return wav;
}

function cover({ colours: [a, b, c, d] }) {
  const canvas = createCanvas(100, 100);
  const x = canvas.getContext("2d");
  x.fillStyle = a;
  x.fillRect(0, 0, 100, 100);
  x.fillStyle = b;
  x.beginPath();
  x.arc(42, 58, 30, 0, 7);
  x.fill();
  x.fillStyle = c;
  x.fillRect(58, 14, 26, 34);
  x.fillStyle = d;
  x.fillRect(12, 84, 60, 6);
  return canvas.toBuffer("image/png");
}

function startFakeItunes(port = 0) {
  // `missing` holds albums that album search leaves out, as Apple does.
  const state = { calls: [], fail: 0, missing: [] };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    const base = `http://localhost:${server.address().port}`;
    if (url.pathname.startsWith("/cover/")) {
      const album = ALBUMS.find((a) => String(a.id) === url.pathname.split("/")[2]);
      return album ? res.end(cover(album)) : res.writeHead(404).end();
    }

    if (url.pathname.startsWith("/clip/")) {
      res.setHeader("Content-Type", "audio/wav");
      res.setHeader("Access-Control-Allow-Origin", "*");
      return res.end(clip(Number(url.pathname.split("/")[2])));
    }

    state.calls.push(req.url);
    if (state.fail) return res.writeHead(state.fail).end();

    const collection = (a) => ({
      wrapperType: "collection", collectionType: "Album", collectionId: a.id, collectionName: a.name, artistName: a.artist, artistId: artistIdOf(a),
      artworkUrl100: `${base}/cover/${a.id}/100x100bb.jpg`, collectionViewUrl: `https://music.apple.com/us/album/${a.id}`,
      primaryGenreName: a.genre, releaseDate: `${a.year}-06-04T07:00:00Z`, trackCount: a.tracks.length,
    });
    let results = [];
    if (url.pathname === "/search") {
      const term = url.searchParams.get("term").toLowerCase();
      const found = ALBUMS.filter((a) => term === "all" || `${a.name} ${a.artist}`.toLowerCase().includes(term));
      results =
        url.searchParams.get("entity") === "song"
          ? found.flatMap((a) => a.tracks.map((t) => ({ ...collection(a), wrapperType: "track", kind: "song", trackName: t })))
          : found.filter((a) => !state.missing.includes(a.id)).map(collection);
    } else if (url.searchParams.get("entity") === "album") {
      const theirs = ALBUMS.filter((a) => String(artistIdOf(a)) === url.searchParams.get("id"));
      if (theirs.length) {
        const [{ artist, genre }] = theirs;
        const id = artistIdOf(theirs[0]);
        const extra = { ...collection(theirs[0]), collectionId: 1901, collectionName: `${theirs[0].name} (Deluxe Edition)`, releaseDate: "2025-01-01T00:00:00Z" };
        const guest = { ...collection(theirs[0]), collectionId: 1902, collectionName: "Someone Else's Album", artistId: 1 };
        results = [{ wrapperType: "artist", artistName: artist, artistId: id, primaryGenreName: genre, artistLinkUrl: "https://music.apple.com/us/artist/" + id }, extra, guest, ...theirs.map(collection)];
      }
    } else {
      const album = ALBUMS.find((a) => String(a.id) === url.searchParams.get("id"));
      if (album) {
        const songs = album.tracks.map((t, i) => {
          const cut = t.lastIndexOf(":");
          return { wrapperType: "track", kind: "song", trackId: album.id * 100 + i, trackName: t.slice(0, cut), trackNumber: i + 1, discNumber: 1, trackTimeMillis: Number(t.slice(cut + 1)) * 1000, previewUrl: `${base}/clip/${i}` };
        });
        // Apple does not promise an order, so give them back to front.
        results = [collection(album), ...songs.reverse()];
      }
    }
    res.setHeader("Content-Type", "text/javascript; charset=utf-8");
    res.end(JSON.stringify({ resultCount: results.length, results }));
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, state, url: `http://localhost:${server.address().port}` })));
}

module.exports = { startFakeItunes, ALBUMS };

if (require.main === module) {
  startFakeItunes(5099).then(({ url }) => console.log(`Stand-in music search on ${url}\nStart the backend with ITUNES_API_URL=${url} and search for "all"`));
}
