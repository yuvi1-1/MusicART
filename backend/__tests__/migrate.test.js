const mongoose = require("mongoose");
const { useApp } = require("./support/setup");
const User = require("../models/User");
const Print = require("../models/Print");
const { migrate } = require("../scripts/migrate-to-prints");

useApp();

it("turns old reviews and diary entries into prints, once, keeping diary notes private", async () => {
  const db = mongoose.connection.db;
  await User.collection.dropIndex("handle_1");
  const { insertedIds: users } = await User.collection.insertMany([
    { username: "Yuvi", email: "a@x.com", password: "x", createdAt: new Date(1) },
    { username: "yuvi", email: "b@x.com", password: "x", createdAt: new Date(2) },
    { username: "Two Words", email: "c@x.com", password: "x", createdAt: new Date(3) },
  ]);
  await db.collection("reviews").insertMany([
    { user: users[0], albumId: "1001", albumName: "WRONG NAME", rating: 4, reviewText: "Great", mood: "so nostalgic", favoriteTrack: "rooftops", createdAt: new Date("2026-06-10") },
    { user: users[0], albumId: "99", albumName: "Gone", rating: 4, reviewText: "?", createdAt: new Date("2026-06-10") },
  ]);
  await db.collection("diaryentries").insertOne({ user: users[0], albumId: "1001", note: "private thought", listenedDate: new Date("2026-06-12") });

  jest.spyOn(console, "error").mockImplementation(() => {});
  const result = await migrate();
  expect(result).toMatchObject({ handles: 3, prints: 2, ratingMissing: 1 });
  expect(result.skipped).toHaveLength(1);
  expect((await User.find().sort({ createdAt: 1 })).map((u) => u.handle)).toEqual(["yuvi", "yuvi2", "two_words"]);

  const [review, diary] = await Print.find().sort({ listenedOn: 1 });
  expect(review).toMatchObject({ albumName: "Monsoon Radio", favouriteTrackName: "Rooftops", note: "Great", noteVisibility: "everyone", listenNumber: 1 });
  expect(review.art).toMatchObject({ rating: 4, energy: 0.3, light: 0.45, favouriteTrack: 5 });
  expect(diary).toMatchObject({ note: "private thought", noteVisibility: "me", listenNumber: 2 });

  expect((await migrate()).prints).toBe(0);
  await db.dropCollection("reviews");
  await db.dropCollection("diaryentries");
});
