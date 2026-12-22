const fs = require("fs");
const os = require("os");
const path = require("path");
const { useApp } = require("./support/setup");

const siteFolder = fs.mkdtempSync(path.join(os.tmpdir(), "musicart-"));
fs.writeFileSync(path.join(siteFolder, "index.html"), "<html><head><title>x</title></head><body></body></html>");
const t = useApp({ siteFolder });

it("puts the album, listener and picture into a shared print link", async () => {
  const { id } = (await t.log(await t.signUp())).body.print;
  const res = await t.api.get(`/p/${id}`);
  expect(res.text).toContain("<title>Monsoon Radio, as heard by yuvi</title>");
  expect(res.text).toMatch(new RegExp(`og:image" content="http://[^"]+/api/prints/${id}/preview.png\\?v=\\d+"`));
});

it("describes galleries and albums, and escapes what people type", async () => {
  const yuvi = await t.signUp();
  await t.api.patch("/api/auth/me").set("Authorization", yuvi.token).send({ bio: '"><script>alert(1)</script> $& $1' });
  const gallery = await t.api.get("/@yuvi");
  expect(gallery.text).toContain("yuvi&#39;s gallery on MusicART");
  expect(gallery.text).not.toContain("<script>");
  expect(gallery.text).toContain("$&amp; $1");
  expect((await t.api.get("/album/1003")).text).toContain("Concrete Summer by Dry Dock");
  expect((await t.api.get("/artist/9000")).text).toContain("<title>The Late Locals on MusicART</title>");
});

it("still sends the site for missing things and unknown pages", async () => {
  const missing = await t.api.get("/p/000000000000000000000000");
  expect(missing.status).toBe(404);
  expect(missing.text).toContain("MusicART");
  expect((await t.api.get("/login")).status).toBe(200);
  const api = await t.api.get("/api/nope");
  expect(api.status).toBe(404);
  expect(api.body.message).toBe("Not found");
});
