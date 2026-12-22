const fs = require("fs");
const os = require("os");
const path = require("path");
const { useApp } = require("./support/setup");
const Club = require("../models/Club");

const siteFolder = fs.mkdtempSync(path.join(os.tmpdir(), "musicart-"));
fs.writeFileSync(path.join(siteFolder, "index.html"), "<html><head><title>x</title></head><body></body></html>");
const t = useApp({ siteFolder });
const as = (user, method, url, body) => t.api[method](url).set("Authorization", user.token).send(body);

/** Leaves one print hidden inside a club, and returns its album. */
async function hiddenPrint(owner, albumId = "1007") {
  const other = await t.signUp("other");
  const { id } = (await as(owner, "post", "/api/clubs", { name: "Night Owls" })).body;
  await as(other, "post", `/api/clubs/join/${(await Club.findById(id)).inviteCode}`);
  await as(owner, "post", `/api/clubs/${id}/rounds`, { albumId });
  await t.log(owner, { albumId, clubId: id, listenedOn: "2026-05-01" });
}

describe("a year", () => {
  it("draws every listen in order, and says true things about them", async () => {
    const asha = await t.signUp("asha");
    await t.log(asha, { albumId: "1003", listenedOn: "2026-03-09", rating: 3, energy: 0.9, light: 0.1 });
    await t.log(asha, { albumId: "1001", listenedOn: "2026-01-02", rating: 5, energy: 0.9, light: 0.9 });
    await t.log(asha, { albumId: "1001", listenedOn: "2026-03-20", rating: 4, energy: 0.8, light: 0.2 });
    await t.log(asha, { albumId: "1002", listenedOn: "2025-12-31" });

    const { body } = await t.api.get("/api/galleries/asha/years/2026");
    expect(body.prints.map((p) => p.albumName)).toEqual(["Monsoon Radio", "Concrete Summer", "Monsoon Radio"]);
    expect(body.art.sides[0].map((ring) => ring.rating)).toEqual([5, 3, 4]);
    expect(body.facts).toMatchObject({ listens: 3, albums: 2, mood: "storm", artist: null, month: null });
    expect(body.facts.top.map((p) => [p.albumName, p.art.rating])).toEqual([["Monsoon Radio", 5], ["Concrete Summer", 3]]);
    expect((await t.api.get("/api/galleries/asha")).body.years).toEqual([{ year: 2026, count: 3 }, { year: 2025, count: 1 }]);
    // The same year always looks the same.
    expect((await t.api.get("/api/galleries/asha/years/2026")).body.art).toEqual(body.art);
  });

  it("leaves out hidden club prints, even for their owner, because the picture is for sharing", async () => {
    const asha = await t.signUp("asha");
    await t.log(asha);
    await hiddenPrint(asha);
    for (const viewer of [asha, await t.signUp("mina")]) {
      const { body } = await as(viewer, "get", "/api/galleries/asha/years/2026");
      expect(body.facts.listens).toBe(1);
      expect(JSON.stringify(body)).not.toContain("Marigold");
    }
  });

  it("handles an empty year, a wrong year and a missing person", async () => {
    await t.signUp("asha");
    expect((await t.api.get("/api/galleries/asha/years/2024")).body).toMatchObject({ prints: [], art: null });
    expect((await t.api.get("/api/galleries/asha/years/2024/preview.png")).status).toBe(404);
    expect((await t.api.get("/api/galleries/asha/years/9999")).status).toBe(404);
    expect((await t.api.get("/api/galleries/asha/years/soon")).status).toBe(404);
    expect((await t.api.get("/api/galleries/nobody/years/2026")).status).toBe(404);
  });

  it("has a picture and a title for shared links", async () => {
    await t.log(await t.signUp("asha"));
    const png = await t.api.get("/api/galleries/asha/years/2026/preview.png");
    expect(png.headers["content-type"]).toBe("image/png");
    const page = await t.api.get("/@asha/2026");
    expect(page.text).toContain("asha&#39;s 2026 in one print");
    expect(page.text).toContain("/api/galleries/asha/years/2026/preview.png");
    expect((await t.api.get("/@asha/followers")).status).toBe(200);
  });
});

describe("a duet", () => {
  it("finds what two people agree on, fight about, and should play next", async () => {
    const [asha, ravi] = [await t.signUp("asha"), await t.signUp("ravi")];
    await t.log(asha, { albumId: "1001", rating: 5, energy: 0.8, light: 0.8 });
    await t.log(ravi, { albumId: "1001", rating: 5, energy: 0.8, light: 0.8 });
    await t.log(asha, { albumId: "1003", rating: 5, energy: 0.9, light: 0.1 });
    await t.log(ravi, { albumId: "1003", rating: 1, energy: 0.1, light: 0.9, note: "secret", noteVisibility: "me" });
    await t.log(asha, { albumId: "1002", rating: 4.5 });
    await t.log(ravi, { albumId: "1004", rating: 2 });

    const { body } = await t.api.get("/api/duets/asha/ravi");
    expect(body).toMatchObject({ isReady: true, sharedCount: 2, counts: [3, 3] });
    expect(body.artists).toEqual([]);
    expect(body.agree.map((p) => p.left.albumName)).toEqual(["Monsoon Radio"]);
    expect(body.fight.map((p) => [p.left.art.rating, p.right.art.rating])).toEqual([[5, 1]]);
    expect(body.forRight.map((p) => p.albumName)).toEqual(["Glass Garden"]);
    expect(body.forLeft).toEqual([]);
    expect(body.percent).toBeGreaterThan(40);
    expect(body.percent).toBeLessThan(75);
    expect(body.art.sides.map((side) => side.length)).toEqual([3, 3]);
    expect(JSON.stringify(body)).not.toContain("secret");

    const other = (await t.api.get("/api/duets/ravi/asha")).body;
    expect(other.percent).toBe(body.percent);
  });

  it("works for people with nothing in common, or nothing at all", async () => {
    const [asha, ravi] = [await t.signUp("asha"), await t.signUp("ravi")];
    expect((await t.api.get("/api/duets/asha/ravi")).body).toMatchObject({ isReady: false, art: null, percent: null });
    await t.log(asha, { albumId: "1001" });
    expect((await t.api.get("/api/duets/asha/ravi")).body).toMatchObject({ isReady: false, counts: [1, 0] });
    expect((await t.api.get("/api/duets/asha/ravi/preview.png")).status).toBe(404);
    await t.log(ravi, { albumId: "1002" });
    expect((await t.api.get("/api/duets/asha/ravi")).body).toMatchObject({ isReady: true, percent: null, sharedCount: 0 });
    expect((await t.api.get("/api/duets/asha/ravi/preview.png")).headers["content-type"]).toBe("image/png");
    expect((await t.api.get("/api/duets/asha/asha")).status).toBe(400);
    expect((await t.api.get("/api/duets/asha/nobody")).status).toBe(404);
  });

  it("does not give away hidden club prints", async () => {
    const asha = await t.signUp("asha");
    const ravi = await t.signUp("ravi");
    await t.log(asha);
    await t.log(ravi, { albumId: "1007" });
    await hiddenPrint(asha);
    for (const viewer of [asha, ravi]) {
      expect((await as(viewer, "get", "/api/duets/asha/ravi")).body).toMatchObject({ sharedCount: 0, counts: [1, 1] });
    }
  });

  it("tells chat apps what the link is", async () => {
    await t.log(await t.signUp("asha"));
    await t.log(await t.signUp("ravi"));
    expect((await t.api.get("/duet/asha/ravi")).text).toContain("asha and ravi, a duet");
    expect((await t.api.get("/duet/asha/ravi")).text).toContain("100% in tune across 1 album");
    expect((await t.api.get("/duet/asha")).text).toContain("Make a duet with asha");
    expect((await t.api.get("/duet/asha/nobody")).status).toBe(404);
  });
});
