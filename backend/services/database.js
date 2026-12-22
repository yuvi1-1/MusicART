const mongoose = require("mongoose");
const { prepareSecret } = require("./secret");

let ready = null;

/** Connects once. Later calls reuse the same connection. */
function connect() {
  ready ??= open().catch((error) => {
    ready = null; // Let the next request try again.
    throw error;
  });
  return ready;
}

async function open() {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGO_URI is missing. Copy .env.example to .env and fill it in.");

  // Hosts often give an address with no database name in it.
  const hasName = /^mongodb(\+srv)?:\/\/[^/]+\/[^?]+/.test(uri);
  await mongoose.connect(uri, { dbName: hasName ? undefined : "musicart", maxPoolSize: 5, serverSelectionTimeoutMS: 10_000 });
  await prepareSecret();
}

module.exports = { connect };
