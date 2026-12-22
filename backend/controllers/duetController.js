const { same, findOwner, describePeople } = require("../services/people");
const { duetOf } = require("../services/duet");
const { previewImage } = require("../services/previewImage");
const { toPublicPrint } = require("./printController");
const { HttpError } = require("../middleware/errors");

async function findPair(req) {
  const [left, right] = await Promise.all([findOwner(req.params.left), findOwner(req.params.right)]);
  if (same(left, right)) throw new HttpError(400, "A duet needs two people");
  return [left, right];
}

async function getDuet(req, res) {
  const [left, right] = await findPair(req);
  const duet = await duetOf(left, right);
  const show = (owner) => (print) => {
    print.user = owner;
    return toPublicPrint(print, req.user);
  };
  // Two ratings apart is a fight. Anything closer is a difference of opinion.
  const agree = duet.shared.filter((pair) => pair.harmony >= 0.8).slice(0, 3);
  const fight = duet.shared.filter((pair) => Math.abs(pair.left.art.rating - pair.right.art.rating) >= 1.5).reverse().slice(0, 3);
  const pair = (p) => ({ left: show(left)(p.left), right: show(right)(p.right) });
  const loved = (prints) => prints.filter((print) => print.art.rating >= 4).slice(0, 3);

  res.json({
    people: await describePeople([left, right], req.user),
    counts: duet.counts,
    isReady: duet.isReady,
    percent: duet.percent,
    sharedCount: duet.shared.length,
    agree: agree.map(pair),
    fight: fight.map(pair),
    artists: duet.artists.slice(0, 5),
    // What each could play next: records the other one loves.
    forRight: loved(duet.onlyLeft).map(show(left)),
    forLeft: loved(duet.onlyRight).map(show(right)),
    art: duet.art,
  });
}

async function getDuetPreview(req, res) {
  const [left, right] = await findPair(req);
  const { art, isReady } = await duetOf(left, right);
  if (!isReady) throw new HttpError(404, "This duet is not ready yet");
  const png = await previewImage(`duet:${JSON.stringify(art)}`, [art]);
  res.type("png").set("Cache-Control", "public, max-age=3600, s-maxage=3600").send(png);
}

module.exports = { getDuet, getDuetPreview };
