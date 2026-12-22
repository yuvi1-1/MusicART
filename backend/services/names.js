// Lowercase words without accents, so "Beyoncé" and "beyonce" match.
// Initials become one word, so "A.R. Rahman", "a r rahman" and "ar rahman" match.
function wordsOf(text) {
  const words =
    text
      .normalize("NFD")
      .replace(/\p{Script=Latin}\p{M}+/gu, (letter) => letter[0])
      .normalize("NFC")
      .toLowerCase()
      .replace(/['’]/g, "")
      .match(/[\p{L}\p{M}\p{N}]+/gu) || [];

  const joined = [];
  let inInitials = false;
  for (const word of words) {
    const isInitial = /^[a-z]$/.test(word);
    if (isInitial && inInitials) joined[joined.length - 1] += word;
    else joined.push(word);
    inInitials = isInitial;
  }
  return joined;
}

// The name as people say it: "Rockstar", not "Rockstar (Original Motion Picture Soundtrack)".
const spokenName = (name) =>
  name
    .replace(/ - (Single|EP)$/i, "")
    .replace(/[([][^)\]]*(soundtrack|deluxe|edition|remaster|expanded)[^)\]]*[)\]]/gi, "");

/** The same record in different editions gives the same key. */
const recordKey = (album) => `${wordsOf(spokenName(album.albumName)).join(" ")}|${wordsOf(album.artistName).join(" ")}`;

module.exports = { wordsOf, spokenName, recordKey };
