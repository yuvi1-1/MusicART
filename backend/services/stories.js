const wiki = require("./wiki");

// Reads what is known about an album or artist, once, and keeps it.

const DAY = 24 * 60 * 60 * 1000;
const KEEP_FOUND = 60 * DAY;
const KEEP_MISSING = 7 * DAY;

// Raise this when stories gain something new, and saved ones are read again.
const STORY_VERSION = 2;

/** "12 March 1967", or as much of the date as is known. */
function dateText(value) {
  if (!value?.time) return null;
  const [, sign, year, month, day] = /^([+-])(\d+)-(\d\d)-(\d\d)/.exec(value.time) || [];
  if (!year || sign === "-") return null;
  if (value.precision < 9) return null;
  if (value.precision === 9) return String(Number(year));
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day) || 1));
  const parts = value.precision === 10 ? { month: "long", year: "numeric" } : { day: "numeric", month: "long", year: "numeric" };
  return date.toLocaleDateString("en-GB", { ...parts, timeZone: "UTC" });
}

/**
 * Wikidata sometimes holds two different dates for one thing. Show the one the
 * article agrees with, or none at all.
 */
function agreedDate(values, text = []) {
  const dates = [...new Set(values.map(dateText).filter(Boolean))];
  if (dates.length < 2) return dates[0] || null;
  const article = text.join(" ");
  const agreed = dates.filter((date) => article.includes(date.slice(-4)));
  // The longest is the most exact: "6 January 1967" rather than "1967".
  const years = new Set((agreed.length ? agreed : dates).map((date) => date.slice(-4)));
  return years.size === 1 ? (agreed.length ? agreed : dates).sort((a, b) => b.length - a.length)[0] : null;
}

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** Turns [label, ids or text, how many to show] into facts, leaving out anything unknown. */
async function factsFrom(rows) {
  const names = await wiki.namesOf(rows.flatMap(([, value, most = 4]) => (Array.isArray(value) ? value.slice(0, most) : [])));
  return rows.flatMap(([label, value, most = 4]) => {
    if (!value) return [];
    if (!Array.isArray(value)) return [{ label, value: String(value) }];
    const known = value.slice(0, most).map((id) => names.get(id)).filter(Boolean);
    if (!known.length) return [];
    const rest = value.length - most;
    return [{ label, value: capital(known.join(", ")) + (rest > 0 ? ` and ${rest} more` : "") }];
  });
}

async function readAlbumStory(album) {
  let itemId = await wiki.itemByAppleId("P2281", album.albumId);
  let page = null;
  if (!itemId) {
    page = await wiki.pageForAlbum(album);
    itemId = page?.item;
  }
  if (!itemId && !page) return null;

  const item = itemId ? await wiki.readItem(itemId) : { claims: {}, page: null };
  const intro = page?.intro || (item.page && (await wiki.introOf(item.page)));
  const isFilm = page?.kind === "film";
  const facts = isFilm
    ? await factsFrom([["Director", wiki.idsOf(item, "P57")], ["Music", wiki.idsOf(item, "P86")], ["Starring", wiki.idsOf(item, "P161")], ["Language", wiki.idsOf(item, "P364")]])
    : await factsFrom([
        ["Produced by", wiki.idsOf(item, "P162")],
        ["Label", wiki.idsOf(item, "P264")],
        ["Recorded at", wiki.idsOf(item, "P483")],
        ["Genres", wiki.idsOf(item, "P136")],
        ["Awards", wiki.idsOf(item, "P166")],
      ]);
  // Where the whole album can be played, when Wikidata knows.
  const spotifyId = isFilm ? null : wiki.textOf(item, "P2205");
  const youtubeId = isFilm ? null : wiki.textOf(item, "P4300");
  if (!intro && !facts.length && !spotifyId && !youtubeId) return null;
  return { kind: isFilm ? "film" : "album", text: intro?.text || [], source: intro?.source || null, facts, spotifyId, youtubeId };
}

async function readArtistStory(artist) {
  let itemId = await wiki.itemByAppleId("P2850", artist.artistId);
  let page = null;
  if (!itemId) {
    page = await wiki.pageForArtist(artist.name);
    itemId = page?.item;
  }
  if (!itemId) return null;

  const item = await wiki.readItem(itemId);
  const [intro, photo] = await Promise.all([page?.intro || (item.page ? wiki.introOf(item.page) : null), wiki.photoOf(item)]);
  const isPerson = wiki.idsOf(item, "P31").includes("Q5");
  // Members with an end date have left.
  const members = wiki.statements(item, "P527").filter((c) => c.mainsnak.datavalue.value.id);
  const [now, before] = [members.filter((c) => !c.qualifiers?.P582), members.filter((c) => c.qualifiers?.P582)].map((list) => list.map((c) => c.mainsnak.datavalue.value.id));
  const website = wiki.textOf(item, "P856");
  const date = (property) => agreedDate(wiki.valuesOf(item, property), intro?.text);

  const facts = await factsFrom(
    isPerson
      ? [
          ["Born", date("P569")],
          ["Died", date("P570")],
          ["From", wiki.idsOf(item, "P19")],
          ["Plays", wiki.idsOf(item, "P1303")],
          ["Genres", wiki.idsOf(item, "P136")],
          ["Label", wiki.idsOf(item, "P264")],
          ["Awards", wiki.idsOf(item, "P166")],
        ]
      : [
          ["Formed", date("P571")],
          ["Ended", date("P576")],
          ["From", wiki.idsOf(item, "P740")],
          ["Members", now, 8],
          ["Former members", before, 8],
          ["Genres", wiki.idsOf(item, "P136")],
          ["Label", wiki.idsOf(item, "P264")],
          ["Awards", wiki.idsOf(item, "P166")],
        ]
  );
  if (!intro && !facts.length) return null;
  return {
    text: intro?.text || [],
    source: intro?.source || null,
    facts,
    photo,
    website: /^https?:\/\//.test(website || "") ? website : null,
    spotifyId: wiki.textOf(item, "P1902"),
  };
}

const reading = new Map();

/** The saved story, or a fresh one. Works for any document with story fields. */
async function storyFor(document, read) {
  const age = Date.now() - (document.storyAt?.getTime() || 0);
  const upToDate = document.storyVersion === STORY_VERSION && age < (document.story ? KEEP_FOUND : KEEP_MISSING);
  if (upToDate) return document.story || null;

  const key = String(document._id);
  if (!reading.has(key)) {
    reading.set(
      key,
      read(document)
        .then(async (story) => {
          document.set({ story: story || undefined, storyAt: new Date(), storyVersion: STORY_VERSION });
          await document.save({ validateModifiedOnly: true });
          return story;
        })
        .finally(() => reading.delete(key))
    );
  }
  try {
    return await reading.get(key);
  } catch (error) {
    // Wikipedia being slow should never break a page. Try again next time.
    console.error("Could not read a story:", error.message);
    return document.story || null;
  }
}

const albumStory = (album) => storyFor(album, readAlbumStory);
const artistStory = (artist) => storyFor(artist, readArtistStory);

module.exports = { albumStory, artistStory, dateText, agreedDate };
