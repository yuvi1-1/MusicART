const mongoose = require("mongoose");
const createApp = require("./app");
const User = require("./models/User");

const PORT = process.env.PORT || 5050;

async function start() {
  for (const name of ["MONGO_URI", "JWT_SECRET"]) {
    if (!process.env[name]) throw new Error(`${name} is missing. Copy .env.example to .env and fill it in.`);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected");

  if (await User.exists({ handle: { $exists: false } })) {
    console.warn("Some accounts are from the first version. Run: npm run migrate");
  }

  const app = createApp();
  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}

start().catch((error) => {
  console.error("Could not start:", error.message);
  process.exit(1);
});
