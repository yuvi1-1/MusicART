const request = require("supertest");

jest.mock("../models/User");
jest.mock("../models/Review");
jest.mock("../models/Favorite");
jest.mock("../models/DiaryEntry");
const User = require("../models/User");
const Review = require("../models/Review");
const Favorite = require("../models/Favorite");
const DiaryEntry = require("../models/DiaryEntry");
const { album, authAs } = require("./helpers");
const app = require("../app");

beforeAll(() => jest.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => jest.resetAllMocks());

const sorted = (value) => ({ sort: jest.fn().mockResolvedValue(value) });

describe("reviews", () => {
  it("requires auth to post a review", async () => {
    const res = await request(app).post("/api/reviews").send(album);
    expect(res.status).toBe(401);
  });

  it("rejects a rating outside 0.5-5", async () => {
    const res = await request(app)
      .post("/api/reviews")
      .set("Authorization", authAs(User))
      .send({ ...album, rating: 6, reviewText: "great" });
    expect(res.status).toBe(400);
  });

  it("rejects a second review of the same album", async () => {
    Review.findOne.mockResolvedValue({ _id: "r0" });
    const res = await request(app)
      .post("/api/reviews")
      .set("Authorization", authAs(User))
      .send({ ...album, rating: 4, reviewText: "great" });
    expect(res.status).toBe(400);
    expect(Review.create).not.toHaveBeenCalled();
  });

  it("creates a review owned by the current user", async () => {
    Review.findOne.mockResolvedValue(null);
    Review.create.mockImplementation(async (d) => {
      const review = { _id: "r1", ...d };
      review.populate = jest.fn().mockResolvedValue(review);
      return review;
    });
    const res = await request(app)
      .post("/api/reviews")
      .set("Authorization", authAs(User))
      .send({ ...album, rating: 4.5, reviewText: "great" });
    expect(res.status).toBe(201);
    expect(Review.create.mock.calls[0][0].user).toBe("u1");
  });

  it("averages album ratings to one decimal", async () => {
    Review.find.mockReturnValue({ populate: () => sorted([{ rating: 4 }, { rating: 5 }, { rating: 4.5 }]) });
    const res = await request(app).get("/api/reviews/album/42");
    expect(res.body).toMatchObject({ totalReviews: 3, averageRating: 4.5 });
  });

  it("forbids deleting someone else's review", async () => {
    const deleteOne = jest.fn();
    Review.findById.mockResolvedValue({ user: "someone-else", deleteOne });
    const res = await request(app).delete("/api/reviews/r1").set("Authorization", authAs(User));
    expect(res.status).toBe(403);
    expect(deleteOne).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing review", async () => {
    Review.findById.mockResolvedValue(null);
    const res = await request(app).delete("/api/reviews/nope").set("Authorization", authAs(User));
    expect(res.status).toBe(404);
  });
});

describe("favorites", () => {
  it("rejects missing album details", async () => {
    const res = await request(app).post("/api/favorites").set("Authorization", authAs(User)).send({ albumId: "42" });
    expect(res.status).toBe(400);
  });

  it("rejects saving the same album twice", async () => {
    Favorite.findOne.mockResolvedValue({ _id: "f0" });
    const res = await request(app).post("/api/favorites").set("Authorization", authAs(User)).send(album);
    expect(res.status).toBe(400);
  });

  it("saves an album", async () => {
    Favorite.findOne.mockResolvedValue(null);
    Favorite.create.mockImplementation(async (d) => ({ _id: "f1", ...d }));
    const res = await request(app).post("/api/favorites").set("Authorization", authAs(User)).send(album);
    expect(res.status).toBe(201);
  });

  it("returns 404 when removing an album that is not saved", async () => {
    Favorite.findOne.mockResolvedValue(null);
    const res = await request(app).delete("/api/favorites/42").set("Authorization", authAs(User));
    expect(res.status).toBe(404);
  });
});

describe("diary", () => {
  it("requires a listened date", async () => {
    const res = await request(app).post("/api/diary").set("Authorization", authAs(User)).send(album);
    expect(res.status).toBe(400);
  });

  it("creates an entry", async () => {
    DiaryEntry.create.mockImplementation(async (d) => ({ _id: "d1", ...d }));
    const res = await request(app)
      .post("/api/diary")
      .set("Authorization", authAs(User))
      .send({ ...album, listenedDate: "2026-12-01", rating: 4 });
    expect(res.status).toBe(201);
    expect(DiaryEntry.create.mock.calls[0][0].user).toBe("u1");
  });

  it("lists only my entries", async () => {
    DiaryEntry.find.mockReturnValue(sorted([{ _id: "d1" }]));
    const res = await request(app).get("/api/diary/me").set("Authorization", authAs(User));
    expect(res.status).toBe(200);
    expect(DiaryEntry.find).toHaveBeenCalledWith({ user: "u1" });
  });

  it("forbids deleting someone else's entry", async () => {
    DiaryEntry.findById.mockResolvedValue({ user: "someone-else", deleteOne: jest.fn() });
    const res = await request(app).delete("/api/diary/d1").set("Authorization", authAs(User));
    expect(res.status).toBe(403);
  });
});
