const createApp = require("./app");
const User = require("./models/User");
const { connect } = require("./services/database");

const PORT = process.env.PORT || 5050;

async function start() {
  await connect();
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
