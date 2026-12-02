/**
 * CLI: npm run seed:consumption
 * Generates fake consumption (+ optional realtime) for ALL users in the DB.
 *
 * Flags:
 *   --force          rewrite consumption in the date window
 *   --with-realtime  also seed realtime readings
 *   --days=120       consumption history length (default 120)
 */
require("dotenv").config();
require("../mongo_connection/mongo");

const mongoose = require("mongoose");
const {
  seedConsumptionForAllUsers,
  seedRealtimeReadings,
} = require("./seedRelatedData");

const force = process.argv.includes("--force");
const withRealtime = process.argv.includes("--with-realtime");
const daysArg = process.argv.find((a) => a.startsWith("--days="));
const days = daysArg ? Number(daysArg.split("=")[1]) : undefined;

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

(async () => {
  try {
    console.log("\n🌱 Starting consumption data seeding...\n");
    await waitForDb();
    console.log("📦 Database connected\n");

    const result = await seedConsumptionForAllUsers({ days, force, quiet: false });

    if (withRealtime) {
      console.log("");
      await seedRealtimeReadings({ force, quiet: false });
    }

    console.log("\n" + "=".repeat(50));
    console.log("📈 Seeding Summary:");
    console.log(`   ✅ Total records created: ${result.created}`);
    console.log(`   ⏭️  Total records skipped: ${result.skipped}`);
    console.log(`   👥 Users processed: ${result.users}`);
    console.log("=".repeat(50));
    console.log("\n✨ Seeding completed successfully!");

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("❌ Error seeding consumption data:", error);
    try {
      await mongoose.connection.close();
    } catch (_) {
      /* ignore */
    }
    process.exit(1);
  }
})();
