const request = require("supertest");

jest.mock("axios");
const axios = require("axios");
const app = require("../app");

beforeAll(() => jest.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => jest.resetAllMocks());

describe("GET /api/music/search", () => {
  it("maps iTunes results to album objects with 600px artwork", async () => {
    axios.get.mockResolvedValue({
      data: {
        results: [
          {
            collectionId: 42,
            collectionName: "DAMN.",
            artistName: "Kendrick Lamar",
            artworkUrl100: "https://img/100x100bb.jpg",
            releaseDate: "2017-04-14",
            trackCount: 14,
            primaryGenreName: "Hip-Hop/Rap",
            collectionViewUrl: "https://music.apple.com/42",
          },
        ],
      },
    });
    const res = await request(app).get("/api/music/search?q=damn");
    expect(res.status).toBe(200);
    expect(res.body[0]).toMatchObject({ id: 42, name: "DAMN.", artworkUrl: "https://img/600x600bb.jpg" });
    expect(axios.get.mock.calls[0][1].params.term).toBe("damn");
  });

  it("returns 500 when iTunes fails", async () => {
    axios.get.mockRejectedValue(new Error("network down"));
    const res = await request(app).get("/api/music/search?q=x");
    expect(res.status).toBe(500);
  });
});
