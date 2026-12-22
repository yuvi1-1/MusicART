const axios = require("axios");
const { wordsOf, spokenName } = require("./names");

// Stories and facts come from Wikipedia and Wikidata, which are free to reuse.
// Wikipedia's words need a credit and a link (CC BY-SA). Wikidata's facts do not.
// https://www.mediawiki.org/wiki/Wikimedia_APIs/Access_policy

const WIKIDATA = "www.wikidata.org";
const WIKIPEDIA = "en.wikipedia.org";
const COMMONS = "commons.wikimedia.org";

// Wikimedia asks every app to say what it is and how to reach its owner.
const AGENT = "MusicART/1.0 (https://musicart-omega.vercel.app; https://github.com/yuvi1-1/MusicART)";

const addressOf = (host) => (process.env.WIKI_API_URL ? `${process.env.WIKI_API_URL}/${host}` : `https://${host}/w/api.php`);

// Wikipedia's search is sometimes too busy to answer, and is fine a moment later.
const TRY_AGAIN_AFTER = [400, 1500];

async function ask(host, params, tries = 0) {
  try {
    const { data } = await axios.get(addressOf(host), {
      params: { format: "json", formatversion: 2, ...params },
      headers: { "User-Agent": AGENT },
      timeout: 8_000,
    });
    if (data.error) throw new Error(`${host}: ${data.error.code}`);
    return data;
  } catch (error) {
    if (tries === TRY_AGAIN_AFTER.length) throw error;
    await new Promise((done) => setTimeout(done, TRY_AGAIN_AFTER[tries]));
    return ask(host, params, tries + 1);
  }
}

/** The Wikidata item that lists this Apple Music id. */
async function itemByAppleId(property, id) {
  const { query } = await ask(WIKIDATA, { action: "query", list: "search", srsearch: `haswbstatement:${property}=${id}`, srlimit: 2 });
  // Two items claiming the same id means one of them is wrong.
  return query.search.length === 1 ? query.search[0].title : null;
}

async function readItem(id) {
  const { entities } = await ask(WIKIDATA, { action: "wbgetentities", ids: id, props: "claims|sitelinks", sitefilter: "enwiki" });
  const item = entities[id];
  return { id, claims: item?.claims || {}, page: item?.sitelinks?.enwiki?.title || null };
}

/** Statements about one thing, best first, without the ones marked as wrong. */
function statements(item, property) {
  const all = (item.claims[property] || []).filter((c) => c.rank !== "deprecated" && c.mainsnak.datavalue);
  const preferred = all.filter((c) => c.rank === "preferred");
  return preferred.length ? preferred : all;
}
const valuesOf = (item, property) => statements(item, property).map((c) => c.mainsnak.datavalue.value);
const idsOf = (item, property) => valuesOf(item, property).map((value) => value.id).filter(Boolean);
const textOf = (item, property) => valuesOf(item, property)[0] || null;

/** English names for a list of items. */
async function namesOf(ids) {
  const unique = [...new Set(ids)].slice(0, 50);
  if (!unique.length) return new Map();
  const { entities } = await ask(WIKIDATA, { action: "wbgetentities", ids: unique.join("|"), props: "labels", languages: "en", languagefallback: 1 });
  return new Map(unique.map((id) => [id, entities[id]?.labels?.en?.value]).filter(([, name]) => name));
}

/** The introduction of an article, as paragraphs. */
async function introOf(title) {
  const { query } = await ask(WIKIPEDIA, {
    action: "query", prop: "extracts|info", exintro: 1, explaintext: 1, inprop: "url", redirects: 1, titles: title,
  });
  const page = query.pages[0];
  if (!page?.extract) return null;
  const text = page.extract
    .split("\n")
    // Pronunciations and birth names in brackets lose their contents as plain text.
    .map((line) => line.replace(/\s*\(\s*[;,]?\s*\)/g, "").replace(/\(\s*[;,]\s*/g, "(").replace(/ {2,}/g, " ").trim())
    .filter(Boolean);
  return text.length ? { text, source: { title: page.title, url: page.fullurl } } : null;
}

async function searchPages(words) {
  const { query } = await ask(WIKIPEDIA, {
    action: "query", generator: "search", gsrsearch: words, gsrlimit: 6, prop: "pageprops|description", ppprop: "wikibase_item|disambiguation",
  });
  return (query?.pages || [])
    .filter((page) => page.pageprops?.disambiguation === undefined)
    .sort((a, b) => a.index - b.index)
    .map((page) => ({ title: page.title, description: page.description || "", item: page.pageprops?.wikibase_item || null }));
}

const sameWords = (a, b) => wordsOf(a).join(" ") === wordsOf(b).join(" ");
const plainTitle = (title) => title.replace(/\s*\([^)]*\)$/, "");
const contains = (text, words) => ` ${wordsOf(text).join(" ")} `.includes(` ${wordsOf(words).join(" ")} `);

/**
 * Finds the article about an album by name. A wrong story is worse than none,
 * so the name, the kind of page, the year and the artist all have to fit.
 */
async function pageForAlbum(album) {
  const name = spokenName(album.name).trim();
  const isSoundtrack = /soundtrack/i.test(album.name);
  const year = album.releaseDate ? new Date(album.releaseDate).getUTCFullYear() : null;
  const nearYear = (description, reach) => {
    const said = /\b(19|20)\d\d\b/.exec(description);
    return !said || !year || Math.abs(Number(said[0]) - year) <= reach;
  };

  const pages = (await searchPages(`${name} ${album.artistName} ${isSoundtrack ? "soundtrack" : "album"}`)).filter((page) => sameWords(plainTitle(page.title), name));
  for (const page of pages) {
    if (!/\b(album|soundtrack|ep|mixtape|extended play|score)\b/i.test(page.description) || !nearYear(page.description, 2)) continue;
    const intro = await introOf(page.title);
    if (intro && album.artistName.split(/,|&/).some((artist) => contains(`${page.description} ${intro.text.join(" ")}`, artist))) {
      return { ...page, intro, kind: "album" };
    }
  }
  // Many film albums have no page of their own, but the film does.
  const film = isSoundtrack && pages.find((page) => /\bfilm\b/i.test(page.description) && nearYear(page.description, 1));
  const intro = film && (await introOf(film.title));
  return intro ? { ...film, intro, kind: "film" } : null;
}

async function pageForArtist(name) {
  const pages = await searchPages(`${name} musician OR singer OR band OR composer`);
  const page = pages.find(
    (p) =>
      sameWords(plainTitle(p.title), name) &&
      /\b(musician|singer|band|rapper|composer|songwriter|producer|dj|group|duo|trio|project|orchestra|guitarist|pianist|vocalist|artist)\b/i.test(p.description)
  );
  const intro = page && (await introOf(page.title));
  return intro ? { ...page, intro } : null;
}

const stripTags = (html) => String(html || "").replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

/** A photo with everything its licence asks us to show, or nothing. */
async function photoOf(item) {
  const file = textOf(item, "P18");
  if (!file) return null;
  const { query } = await ask(COMMONS, {
    action: "query", titles: `File:${file}`, prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: 960, iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl",
  });
  const info = query.pages[0]?.imageinfo?.[0];
  const about = info?.extmetadata || {};
  const license = stripTags(about.LicenseShortName?.value);
  if (!info?.thumburl || !license) return null;
  return {
    url: info.thumburl,
    width: info.thumbwidth,
    height: info.thumbheight,
    credit: stripTags(about.Artist?.value).replace(/\s*\(https?:[^)]*\)/g, "").slice(0, 80) || "Unknown author",
    license,
    licenseUrl: /^https?:/.test(about.LicenseUrl?.value || "") ? about.LicenseUrl.value : null,
    page: info.descriptionurl,
  };
}

module.exports = { itemByAppleId, readItem, statements, valuesOf, idsOf, textOf, namesOf, introOf, pageForAlbum, pageForArtist, photoOf };
