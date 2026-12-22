const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server-core");
const { startFakeItunes } = require("./fakeItunes");
const { startFakeWiki } = require("./fakeWiki");

process.env.JWT_SECRET = "test-secret";
process.env.FEATURED_ALBUMS = "1003,1001,1002,1004,1005,1006,404";

/** Starts a throwaway database, the stand-in music search and the app. */
function useApp(options) {
  const ctx = {};

  beforeAll(async () => {
    ctx.mongo = await MongoMemoryServer.create();
    await mongoose.connect(ctx.mongo.getUri());
    ctx.itunes = await startFakeItunes();
    process.env.ITUNES_API_URL = ctx.itunes.url;
    ctx.wiki = await startFakeWiki();
    process.env.WIKI_API_URL = ctx.wiki.url;
    ctx.app = require("../../app")(options);
    ctx.api = request(ctx.app);
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  }, 120_000);

  afterEach(async () => {
    await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
    ctx.itunes.state.fail = 0;
    ctx.itunes.state.calls.length = 0;
    ctx.wiki.state.fail = false;
    ctx.wiki.state.busy = 0;
    ctx.wiki.state.calls.length = 0;
    require("../../services/itunes").resetLimit();
    require("../../services/albums").clearSearches();
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await ctx.mongo?.stop();
    await new Promise((done) => ctx.itunes.server.close(done));
    await new Promise((done) => ctx.wiki.server.close(done));
  });

  ctx.signUp = async (username = "yuvi") => {
    const res = await ctx.api.post("/api/auth/register").send({ username, email: `${username}@x.com`, password: "secret123" });
    return { token: `Bearer ${res.body.token}`, ...res.body.user };
  };

  ctx.log = (user, changes = {}) =>
    ctx.api.post("/api/prints").set("Authorization", user.token).send({
      albumId: "1001", rating: 4.5, energy: 0.8, light: 0.7, favouriteTrack: 3, seed: 21,
      listenedOn: "2026-12-20", note: "Felt like the last train home.", noteVisibility: "everyone", ...changes,
    });

  return ctx;
}

module.exports = { useApp };
