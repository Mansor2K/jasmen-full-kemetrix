const mongo = require("mongoose");

const connection_local = "mongodb://127.0.0.1:27018/water-App";
const connection_vps = "mongodb://127.0.0.1:27017/water-App";

// Prefer MONGO_URL (Atlas / Railway). Strip trailing semicolon if present.
const mongoUrl = (process.env.MONGO_URL || "").trim().replace(/;$/, "");

const connectionString =
  mongoUrl ||
  (process.env.NODE_ENV === "production" ? connection_vps : connection_local);

if (!mongoUrl) {
  console.warn(
    "MONGO_URL is not set — falling back to localhost. Set MONGO_URL for Railway/Atlas."
  );
}

mongo
  .connect(connectionString)
  .then(() => {
    console.log("connected mongoose successful");
  })
  .catch((error) => console.error("MongoDB connection error:", error));
