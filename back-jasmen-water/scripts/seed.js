/**
 * CLI entry:
 *   npm run seed
 *   npm run seed:reset
 *   npm run seed:full
 *   npm run seed:full -- --force-related
 */
require("dotenv").config();
require("../mongo_connection/mongo");

const mongoose = require("mongoose");
const {
  runSeed,
  runFullSeed,
  getAccounts,
  CLIENTS,
  CLIENT_PASSWORD,
  STAFF_ADMIN_EMAIL,
  STAFF_ADMIN_PASSWORD,
} = require("./seedData");

const forceSettings = process.argv.includes("--force-settings");
const resetPasswords = process.argv.includes("--reset-passwords");
const full = process.argv.includes("--full");
const forceRelated = process.argv.includes("--force-related");
const enrichExisting =
  process.argv.includes("--enrich") || full || forceRelated;

const waitForDb = async () => {
  if (mongoose.connection.readyState === 1) return;
  await Promise.race([
    mongoose.connection.asPromise(),
    new Promise((_, reject) =>
      setTimeout(
        () =>
          reject(
            new Error(
              "MongoDB connection timeout (30s). Check MONGO_URL and Atlas Network Access."
            )
          ),
        30000
      )
    ),
  ]);
};

const printCredentials = () => {
  const accounts = getAccounts();
  console.log("\n" + "=".repeat(56));
  console.log("✨ TEST ACCOUNTS");
  console.log("=".repeat(56));
  console.log(
    `\nSUPERADMIN: ${accounts.admin.email}  /  ${accounts.admin.password}`
  );
  console.log(
    `STAFF ADMIN: ${STAFF_ADMIN_EMAIL}  /  ${STAFF_ADMIN_PASSWORD}`
  );
  console.log(`CLIENTS password: ${CLIENT_PASSWORD}`);
  for (const c of CLIENTS) {
    console.log(
      `   - ${c.email}  |  ${c.userName}  |  ${c.buildingCode} room ${c.roomNumber}`
    );
  }
  console.log("=".repeat(56) + "\n");
};

(async () => {
  try {
    console.log(
      full
        ? "\n🌱 Jasmen Water — FULL relational seed...\n"
        : "\n🌱 Jasmen Water — seeding starter data...\n"
    );
    if (!process.env.MONGO_URL) {
      console.warn(
        "⚠️  MONGO_URL missing — using mongo.js localhost fallback\n"
      );
    }
    await waitForDb();
    console.log("📦 Database connected\n");

    if (full) {
      await runFullSeed({
        resetPasswords,
        forceSettings,
        forceRelated,
        quiet: false,
      });
    } else {
      await runSeed({
        resetPasswords,
        forceSettings,
        enrichExisting,
        quiet: false,
      });
    }

    printCredentials();

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("\n❌ Seed failed:", error.message || error);
    try {
      await mongoose.connection.close();
    } catch (_) {
      /* ignore */
    }
    process.exit(1);
  }
})();
