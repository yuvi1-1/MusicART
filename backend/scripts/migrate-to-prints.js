// Turns old reviews and diary entries into prints, and gives every existing
// account a unique handle. Safe to run more than once. The old collections
// are left in place, so nothing is lost.
//
//   npm run migrate
//
// It can be slow: Apple allows about 20 album lookups a minute.

const mongoose = require("mongoose");
require("dotenv").config({ quiet: true });
const User = require("../models/User");
const Print = require("../models/Print");
const { getAlbum } = require("../services/albums");

// Moods used to be typed as text. Common words get a sensible place on the
// mood map [energy, light]; anything else starts in the middle.
const MOODS = {
  hype: [0.9, 0.8], excited: [0.85, 0.85], happy: [0.65, 0.9], energetic: [0.9, 0.75], euphoric: [0.85, 0.95],
  chill: [0.15, 0.7], calm: [0.1, 0.65], relaxed: [0.1, 0.75], peaceful: [0.05, 0.8], dreamy: [0.25, 0.65],
  nostalgic: [0.3, 0.45], sad: [0.2, 0.15], melancholic: [0.25, 0.2], lonely: [0.15, 0.1], heartbroken: [0.4, 0.05],
  angry: [0.95, 0.1], dark: [0.65, 0.08], anxious: [0.75, 0.2], intense: [0.85, 0.25],
};

function readMood(text = "") {
  const word = text.toLowerCase().match(/[a-z]+/g)?.find((w) => MOODS[w]);
  return word ? MOODS[word] : [0.5, 0.5];
}

function seedFrom(id) {
  return parseInt(String(id).slice(-7), 16);
}

async function addHandles() {
  const users = User.collection;
  const taken = new Set(await users.distinct("handle", { handle: { $type: "string" } }));
  let added = 0;
  for await (const user of users.find({ handle: { $exists: false } }).sort({ createdAt: 1 })) {
    const base = String(user.username || "").toLowerCase().replace(/[^a-z0-9_]+/g, "_").slice(0, 20).padEnd(3, "_");
    let handle = base;
    for (let n = 2; taken.has(handle); n++) handle = `${base}${n}`;
    taken.add(handle);
    await users.updateOne({ _id: user._id }, { $set: { handle } });
    added++;
  }
  return added;
}

async function migrate() {
  const db = mongoose.connection.db;
  const result = { handles: await addHandles(), prints: 0, skipped: [], ratingMissing: 0 };
  await User.syncIndexes();
  await Print.syncIndexes();

  const old = [];
  for (const entry of await db.collection("reviews").find().toArray()) {
    old.push({ ...entry, key: `review:${entry._id}`, date: entry.createdAt, text: entry.reviewText, seenBy: "everyone" });
  }
  for (const entry of await db.collection("diaryentries").find().toArray()) {
    // Diary notes were private, so they stay private.
    old.push({ ...entry, key: `diary:${entry._id}`, date: entry.listenedDate, text: entry.note, seenBy: "me" });
  }
  old.sort((a, b) => a.date - b.date);

  for (const entry of old) {
    if (await Print.exists({ migratedFrom: entry.key })) continue;
    try {
      const album = await getAlbum(entry.albumId, { wait: true });
      if (!album.tracks.length) throw new Error("no track list");
      const wanted = (entry.favoriteTrack || "").trim().toLowerCase();
      const track = wanted ? album.tracks.findIndex((t) => t.name.toLowerCase().includes(wanted)) : -1;
      const [energy, light] = readMood(entry.mood);
      if (!entry.rating) result.ratingMissing++;

      await Print.create({
        user: entry.user,
        albumId: album.albumId,
        // The catalogue's name, because old reviews could carry the wrong one.
        albumName: album.name,
        artistName: album.artistName,
        favouriteTrackName: track >= 0 ? album.tracks[track].name : "",
        listenedOn: entry.date,
        listenNumber: 1 + (await Print.countDocuments({ user: entry.user, albumId: album.albumId })),
        note: entry.text || "",
        noteVisibility: entry.seenBy,
        migratedFrom: entry.key,
        art: {
          engine: 1,
          palette: album.palette,
          bands: album.tracks.map((t) => Math.round(t.durationMs / 1000) || 180),
          energy,
          light,
          // Ratings were optional in the old diary. A missing one becomes 3.
          rating: Math.round((entry.rating || 3) * 2) / 2,
          favouriteTrack: track >= 0 ? track : null,
          seed: seedFrom(entry._id),
        },
      });
      result.prints++;
    } catch (error) {
      result.skipped.push(`${entry.key} (${entry.albumName}): ${error.message}`);
    }
  }
  return result;
}

module.exports = { migrate, readMood };

if (require.main === module) {
  mongoose
    .connect(process.env.MONGO_URI, { autoIndex: false })
    .then(migrate)
    .then((result) => {
      console.log(`Accounts given a handle: ${result.handles}`);
      console.log(`Prints made: ${result.prints} (${result.ratingMissing} had no rating and got 3 stars)`);
      if (result.skipped.length) console.log(`Skipped, run again to retry:\n  ${result.skipped.join("\n  ")}`);
    })
    .catch((error) => {
      console.error("Migration failed:", error.message);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}
