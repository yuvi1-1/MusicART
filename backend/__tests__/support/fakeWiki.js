// A stand-in for Wikipedia, Wikidata and Wikimedia Commons, with stories for
// the invented albums in fakeItunes.js.
const http = require("http");
const { createCanvas } = require("@napi-rs/canvas");

const item = (id) => ({ mainsnak: { datavalue: { value: { id } } }, rank: "normal" });
const text = (value) => ({ mainsnak: { datavalue: { value } }, rank: "normal" });
const day = (time, precision = 11) => ({ mainsnak: { datavalue: { value: { time, precision } } }, rank: "normal" });

const LABELS = {
  Q50: "Farida Sen", Q51: "Low Tide Records", Q52: "indie pop", Q53: "dream pop", Q54: "Studio Nadi", Q55: "Mumbai", Q56: "Ishaan Roy",
  Q57: "Leela Pinto", Q58: "Dev Anand Rao", Q59: "ambient music", Q60: "Kochi", Q61: "veena", Q62: "Best Alternative Album",
};

const ITEMS = {
  Q1: {
    page: "Monsoon Radio",
    claims: {
      P2281: [text("1001")], P162: [item("Q50")], P264: [item("Q51")], P136: [item("Q52"), item("Q53")], P483: [item("Q54")], P166: [item("Q62")],
      P2205: [{ ...text("oldSpotifyId"), rank: "deprecated" }, text("spotifyMonsoon1234567")], P4300: [text("PLmonsoon")],
    },
  },
  Q2: {
    page: "The Late Locals",
    claims: {
      P2850: [text("9000")], P31: [item("Q215380")], P571: [day("+2016-00-00T00:00:00Z", 9)], P740: [item("Q55")], P136: [item("Q52")],
      P527: [item("Q56"), item("Q57"), { ...item("Q58"), qualifiers: { P582: [{}] } }], P856: [text("https://latelocals.example")], P18: [text("Late Locals.jpg")],
    },
  },
  Q3: { page: "Glass Garden (album)", claims: { P264: [item("Q51")] } },
  Q4: { page: "Nila Rao", claims: { P31: [item("Q5")], P569: [day("+1988-03-12T00:00:00Z")], P19: [item("Q60")], P1303: [item("Q61")], P136: [item("Q59")] } },
  Q5: { page: "Glass Garden", claims: {} },
  Q6: { page: "रात की रेल", claims: { P57: [item("Q56")] } },
};

const PAGES = [
  { title: "Monsoon Radio", item: "Q1", description: "2021 studio album by The Late Locals", words: "Monsoon Radio is the second studio album by Indian indie pop band The Late Locals, released on 2 July 2021 by Low Tide Records. It was written on the last trains of the Western line, and recorded in nineteen days while the city was flooded.\nThe band recorded rain on the studio roof each night and tuned every song to it. Producer Farida Sen asked them to play in the dark, which the singer Ishaan Roy has called the best and worst idea anyone had that year.\nIt was named one of the best albums of 2021 by several magazines, and “Last Local” became the band’s best known song. The album was performed in full on a moving train in 2022.\nA tenth of the money it made went to flood repair." },
  { title: "The Late Locals", item: "Q2", description: "Indian indie pop band", words: "The Late Locals ( ; also written as Late Locals) are an Indian indie pop band formed in Mumbai in 2016. They take their name from the last trains home, and are known for songs about the city at night.\nThe band met as students and played their first show in a tea shop. Their second album, Monsoon Radio, brought them listeners around the world." },
  { title: "Glass Garden", item: "Q5", description: "Botanical garden in Kochi, India", words: "Glass Garden is a botanical garden, where Nila Rao once played." },
  { title: "Glass Garden (album)", item: "Q3", description: "2019 studio album by Nila Rao", words: "Glass Garden is an ambient album by Nila Rao." },
  { title: "Nila Rao", item: "Q4", description: "Indian musician (born 1988)", words: "Nila Rao (born 12 March 1988) is an Indian musician who plays the veena through old tape machines." },
  { title: "Concrete Summer", item: "Q7", description: "1974 film by Someone Else", words: "Concrete Summer is a film." },
  { title: "रात की रेल", item: "Q6", description: "2018 Indian film by Ishaan Roy", words: "रात की रेल is a 2018 Indian Hindi-language film about a night train." },
  { title: "Night Shift", item: "Q8", description: "Topics referred to by the same term", isList: true, words: "Night Shift may refer to:" },
];

function photo() {
  const canvas = createCanvas(960, 720);
  const x = canvas.getContext("2d");
  const sky = x.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, "#1a2b3a");
  sky.addColorStop(1, "#c96f4a");
  x.fillStyle = sky;
  x.fillRect(0, 0, 960, 720);
  x.fillStyle = "#0b1218";
  [180, 420, 700].forEach((at, i) => {
    x.beginPath();
    x.arc(at, 330 + i * 20, 62, 0, 7);
    x.fill();
    x.fillRect(at - 95, 400 + i * 20, 190, 400);
  });
  return canvas.toBuffer("image/jpeg");
}

function answer(host, q, base) {
  if (host === "www.wikidata.org" && q.list === "search") {
    const [, property, value] = /haswbstatement:(P\d+)=(\S+)/.exec(q.srsearch);
    const found = Object.keys(ITEMS).filter((id) => ITEMS[id].claims[property]?.some((c) => c.mainsnak.datavalue.value === value));
    return { query: { search: found.map((title) => ({ title })) } };
  }
  if (host === "www.wikidata.org") {
    const ids = q.ids.split("|");
    if (q.props === "labels") return { entities: Object.fromEntries(ids.map((id) => [id, { labels: LABELS[id] ? { en: { value: LABELS[id] } } : {} }])) };
    return { entities: Object.fromEntries(ids.map((id) => [id, { claims: ITEMS[id]?.claims || {}, sitelinks: ITEMS[id]?.page ? { enwiki: { title: ITEMS[id].page } } : {} }])) };
  }
  if (host === "en.wikipedia.org" && q.generator === "search") {
    const words = q.gsrsearch.toLowerCase();
    const pages = PAGES.filter((p) => words.includes(p.title.replace(/ \(.*/, "").toLowerCase()));
    return pages.length
      ? { query: { pages: pages.map((p, i) => ({ title: p.title, index: i + 1, description: p.description, pageprops: { wikibase_item: p.item, ...(p.isList && { disambiguation: "" }) } })) } }
      : { batchcomplete: true };
  }
  if (host === "en.wikipedia.org") {
    const page = PAGES.find((p) => p.title === q.titles);
    return { query: { pages: [page ? { title: page.title, extract: page.words, fullurl: `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title)}` } : { title: q.titles, missing: true }] } };
  }
  return {
    query: {
      pages: [{
        imageinfo: [{
          thumburl: `${base}/photo.jpg`, thumbwidth: 960, thumbheight: 720, descriptionurl: "https://commons.wikimedia.org/wiki/File:Late_Locals.jpg",
          extmetadata: { Artist: { value: '<a href="//x">Asha &amp; Co</a>' }, LicenseShortName: { value: "CC BY-SA 4.0" }, LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/4.0" } },
        }],
      }],
    },
  };
}

function startFakeWiki(port = 0) {
  // `busy` is how many calls to refuse the way a busy Wikipedia does.
  const state = { calls: [], fail: false, busy: 0 };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    const base = `http://${req.headers.host}`;
    if (url.pathname === "/photo.jpg") return res.setHeader("Content-Type", "image/jpeg").end(photo());
    state.calls.push(req.url);
    if (state.fail) return res.writeHead(503).end();
    res.setHeader("Content-Type", "application/json");
    if (state.busy > 0) {
      state.busy -= 1;
      return res.end(JSON.stringify({ error: { code: "cirrussearch-too-busy-error" } }));
    }
    res.end(JSON.stringify(answer(url.pathname.slice(1), Object.fromEntries(url.searchParams), base)));
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, state, url: `http://localhost:${server.address().port}` })));
}

module.exports = { startFakeWiki };

if (require.main === module) startFakeWiki(5098).then(({ url }) => console.log(`Stand-in Wikipedia on ${url}`));
