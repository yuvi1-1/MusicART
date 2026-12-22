// Stands in for Google: signs notes with its own key and serves the public half.
const http = require("http");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const CLIENT_ID = "test-client.apps.googleusercontent.com";

function startFakeGoogle(port = 0) {
  const pair = () => crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const { publicKey, privateKey } = pair();
  const stranger = pair().privateKey;
  const state = { calls: 0, fail: false };
  const server = http.createServer((req, res) => {
    state.calls += 1;
    if (state.fail) return res.writeHead(500).end();
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" }] }));
  });

  /** A signed note about someone. Override any claim to try a bad one. */
  const note = (email, claims = {}, { key = privateKey, kid = "k1", algorithm = "RS256" } = {}) => {
    const now = Math.floor(Date.now() / 1000);
    return jwt.sign(
      { iss: "https://accounts.google.com", aud: CLIENT_ID, sub: `g-${email}`, email, email_verified: true, given_name: email.split("@")[0], iat: now, exp: now + 3600, ...claims },
      key,
      { algorithm, keyid: kid }
    );
  };
  return new Promise((resolve) =>
    server.listen(port, () => resolve({ server, state, note, stranger, publicKey, url: `http://localhost:${server.address().port}` }))
  );
}

module.exports = { startFakeGoogle, CLIENT_ID };
