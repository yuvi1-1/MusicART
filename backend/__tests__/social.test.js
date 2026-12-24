const { useApp } = require("./support/setup");
const Comment = require("../models/Comment");
const Like = require("../models/Like");

const t = useApp();
const as = (user) => ({
  get: (path) => t.api.get(path).set("Authorization", user.token),
  put: (path) => t.api.put(path).set("Authorization", user.token),
  post: (path, body) => t.api.post(path).set("Authorization", user.token).send(body),
  remove: (path) => t.api.delete(path).set("Authorization", user.token),
});

async function setUp() {
  const [asha, ben, cara] = [await t.signUp("asha"), await t.signUp("ben"), await t.signUp("cara")];
  const print = (await t.log(asha)).body.print;
  return { asha, ben, cara, print, comments: `/api/prints/${print.id}/comments`, like: `/api/prints/${print.id}/like` };
}
const unread = async (user) => (await as(user).get("/api/activity/unread")).body.count;
const textsFor = async (user, path) => (await (user ? as(user).get(path) : t.api.get(path))).body.comments.map((c) => c.text);

test("liking counts once per person and can be taken back", async () => {
  const { ben, print, like } = await setUp();
  await Promise.all([as(ben).put(like), as(ben).put(like)]);
  expect((await as(ben).put(like)).body).toMatchObject({ likes: 1, iLike: true });
  expect((await t.api.get(`/api/prints/${print.id}`)).body.print).toMatchObject({ likes: 1, comments: 0, iLike: false });
  expect((await as(ben).remove(like)).body).toMatchObject({ likes: 0, iLike: false });
  expect((await t.api.put(like)).status).toBe(401);
});

test("walls show how many people liked and talked about each print", async () => {
  const { ben, comments, like } = await setUp();
  await as(ben).put(like);
  await as(ben).post(comments, { text: "This one hits" });
  for (const path of ["/api/galleries/asha", "/api/prints/recent", "/api/music/albums/1001/prints"]) {
    expect((await as(ben).get(path)).body.prints[0]).toMatchObject({ likes: 1, comments: 1, iLike: true });
  }
});

test("the writer or the print's owner can delete a comment, and nobody else", async () => {
  const { asha, ben, cara, comments } = await setUp();
  const first = (await as(ben).post(comments, { text: "  First!  " })).body.comment;
  const second = (await as(ben).post(comments, { text: "Second" })).body.comment;
  expect(first).toMatchObject({ text: "First!", isMine: true, canDelete: true });
  expect((await as(cara).remove(`/api/comments/${first.id}`)).status).toBe(403);
  expect((await as(ben).remove(`/api/comments/${first.id}`)).status).toBe(200);
  expect((await as(asha).remove(`/api/comments/${second.id}`)).status).toBe(200);
  expect(await textsFor(null, comments)).toEqual([]);
});

test("rejects empty, long and too many comments", async () => {
  const { ben, comments } = await setUp();
  for (const text of ["", "   ", "x".repeat(501), 5, { $gt: "" }]) expect((await as(ben).post(comments, { text })).status).toBe(400);
  for (let i = 0; i < 12; i++) expect((await as(ben).post(comments, { text: `${i}` })).status).toBe(201);
  expect((await as(ben).post(comments, { text: "one more" })).status).toBe(429);
});

test("a reported comment goes for that person at once, and for everyone after three", async () => {
  const { asha, ben, cara, print, comments } = await setUp();
  const { id } = (await as(ben).post(comments, { text: "Something nasty" })).body.comment;
  const report = (user) => as(user).post(`/api/comments/${id}/report`);
  await report(asha);
  await report(asha);
  await report(asha);
  expect(await textsFor(asha, comments)).toEqual([]);
  expect(await textsFor(cara, comments)).toEqual(["Something nasty"]);
  await report(cara);
  await report(await t.signUp("dev"));
  expect(await textsFor(null, comments)).toEqual([]);
  expect((await t.api.get(`/api/prints/${print.id}`)).body.print.comments).toBe(0);
  expect((await report(ben)).status).toBe(400);
});

test("blocking removes what someone left and stops them coming back", async () => {
  const { asha, ben, cara, comments, like } = await setUp();
  await as(ben).put("/api/people/asha/follow");
  await as(ben).put(like);
  await as(ben).post(comments, { text: "Hello" });
  const carasPrint = (await t.log(cara)).body.print;
  await as(ben).post(`/api/prints/${carasPrint.id}/comments`, { text: "Hi Cara" });

  expect((await as(asha).put("/api/people/ben/block")).body.isBlocked).toBe(true);
  expect((await as(asha).get("/api/galleries/asha")).body).toMatchObject({ follow: { followers: 0 }, prints: [{ likes: 0, comments: 0 }] });
  for (const answer of [as(ben).put(like), as(ben).post(comments, { text: "Hello?" }), as(ben).put("/api/people/asha/follow")]) {
    expect((await answer).status).toBe(403);
  }
  // Asha no longer reads Ben anywhere, but Cara still does.
  expect(await textsFor(asha, `/api/prints/${carasPrint.id}/comments`)).toEqual([]);
  expect(await textsFor(cara, `/api/prints/${carasPrint.id}/comments`)).toEqual(["Hi Cara"]);

  expect((await as(asha).get("/api/people/blocked")).body.people).toEqual([{ username: "ben", handle: "ben" }]);
  await as(asha).remove("/api/people/ben/block");
  expect((await as(ben).put(like)).status).toBe(200);
  expect((await as(asha).put("/api/people/asha/block")).status).toBe(400);
});

test("activity shows likes, comments, replies and follows, and counts what is new", async () => {
  const { asha, ben, cara, comments, like } = await setUp();
  await as(ben).put(like);
  await as(ben).post(comments, { text: "Lovely" });
  await as(cara).put("/api/people/asha/follow");
  // Your own doings are not news to you.
  await as(asha).put(like);
  await as(asha).post(comments, { text: "Thank you" });

  const { events } = (await as(asha).get("/api/activity")).body;
  expect(events.map((e) => `${e.person.handle} ${e.kind}`)).toEqual(["cara follow", "ben comment", "ben like"]);
  expect(events[1]).toMatchObject({ text: "Lovely", print: { albumName: expect.any(String) } });
  expect((await as(ben).get("/api/activity")).body.events.map((e) => `${e.person.handle} ${e.kind}`)).toEqual(["asha reply"]);

  expect(await unread(asha)).toBe(3);
  await as(asha).post("/api/activity/seen");
  expect(await unread(asha)).toBe(0);
  expect((await t.api.get("/api/activity")).status).toBe(401);
});

test("a print its club is hiding cannot be liked, read or talked about", async () => {
  const { asha, ben, print, comments, like } = await setUp();
  await require("../models/Print").updateOne({ _id: print.id }, { sealedUntil: new Date(Date.now() + 1e7) });
  for (const answer of [as(ben).put(like), as(asha).put(like), as(ben).get(comments), as(ben).post(comments, { text: "Hi" })]) {
    expect((await answer).status).toBe(404);
  }
});

test("deleting a print or an account takes its likes and comments with it", async () => {
  const { asha, ben, print, comments, like } = await setUp();
  await as(ben).put(like);
  await as(ben).post(comments, { text: "Hi" });
  await as(asha).remove(`/api/prints/${print.id}`);
  expect([await Like.countDocuments(), await Comment.countDocuments()]).toEqual([0, 0]);

  const next = (await t.log(asha)).body.print;
  await as(ben).put(`/api/prints/${next.id}/like`);
  await as(ben).post(`/api/prints/${next.id}/comments`, { text: "Hi again" });
  expect((await as(ben).get("/api/auth/me/data")).body).toMatchObject({ comments: [{ text: "Hi again" }], likedPrints: [{ album: expect.any(String) }] });
  await as(ben).post("/api/auth/me/delete", { password: "secret123" });
  expect((await t.api.get(`/api/prints/${next.id}`)).body.print).toMatchObject({ likes: 0, comments: 0 });
});
