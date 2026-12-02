/**
 * Relational demo data: Consumption + RealTimeReading for all users.
 * Used by `npm run seed:full` and `npm run seed:consumption`.
 */
const Consumption = require("../model/consumption");
const RealTimeReading = require("../model/realTimeReading");
const User = require("../model/user");

const random = (min, max) => Math.random() * (max - min) + min;
const randomInt = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const formatDate = (date) => date.toISOString().split("T")[0];

const generateDailyConsumption = (
  baseConsumption,
  date,
  dayOfWeek,
  month,
  userIndex,
  hasLeak = false,
  leakStartDay = null
) => {
  let variation = 1;

  if (dayOfWeek === 0 || dayOfWeek === 6) variation += random(0.1, 0.3);
  if (month >= 5 && month <= 8) variation += random(0.2, 0.4);
  else if (month >= 11 || month <= 1) variation += random(0.1, 0.2);
  variation += random(-0.2, 0.2);

  let dailyConsumption = Math.max(10, baseConsumption * variation);
  let avgFlowRate = random(15, 45);
  let maxFlowRate = avgFlowRate * random(1.5, 2.5);
  let minFlowRate = avgFlowRate * random(0.3, 0.7);
  let avgConsumption = dailyConsumption * random(0.8, 1.2);
  let maxConsumption = dailyConsumption * random(1.2, 1.8);
  let minConsumption = dailyConsumption * random(0.3, 0.7);
  let totalReadings = randomInt(50, 200);
  let resetCount = randomInt(0, 3);
  let statusChanges = randomInt(5, 25);

  if (hasLeak && leakStartDay && date >= leakStartDay) {
    const daysSinceStart = Math.floor(
      (date - leakStartDay) / (1000 * 60 * 60 * 24)
    );
    const leakType = userIndex % 4;

    switch (leakType) {
      case 0:
        dailyConsumption = baseConsumption * random(0.2, 0.4);
        avgFlowRate = random(8, 15);
        minFlowRate = random(5, 10);
        maxFlowRate = avgFlowRate * random(1.2, 1.5);
        statusChanges = randomInt(0, 2);
        totalReadings = randomInt(150, 300);
        break;
      case 1:
        if (daysSinceStart <= 5) {
          dailyConsumption = baseConsumption * random(2.5, 4.0);
          avgFlowRate = random(60, 90);
          statusChanges = randomInt(30, 50);
          resetCount = randomInt(3, 8);
        } else if (daysSinceStart <= 10) {
          dailyConsumption = baseConsumption * random(1.8, 2.5);
          avgFlowRate = random(45, 70);
          statusChanges = randomInt(20, 35);
        } else {
          dailyConsumption = baseConsumption * random(1.3, 1.8);
          avgFlowRate = random(35, 55);
          statusChanges = randomInt(15, 25);
        }
        break;
      case 2:
        dailyConsumption = baseConsumption * random(0.6, 0.9);
        avgFlowRate = random(20, 35);
        statusChanges = randomInt(1, 5);
        totalReadings = randomInt(200, 400);
        minFlowRate = random(15, 25);
        break;
      case 3: {
        const leakSeverity = Math.min(1.0, daysSinceStart / 30);
        dailyConsumption =
          baseConsumption * (1.0 + leakSeverity * random(0.5, 1.0));
        avgFlowRate = random(25, 50) * (1 + leakSeverity * 0.5);
        statusChanges = randomInt(8, 20);
        if (daysSinceStart > 20) resetCount = randomInt(2, 6);
        break;
      }
    }

    maxFlowRate = avgFlowRate * random(1.5, 2.5);
    minFlowRate = Math.min(minFlowRate, avgFlowRate * random(0.3, 0.7));
    avgConsumption = dailyConsumption * random(0.8, 1.2);
    maxConsumption = dailyConsumption * random(1.2, 1.8);
    minConsumption = dailyConsumption * random(0.3, 0.7);
  }

  return {
    dailyConsumption: parseFloat(dailyConsumption.toFixed(2)),
    maxConsumption: parseFloat(maxConsumption.toFixed(2)),
    minConsumption: parseFloat(minConsumption.toFixed(2)),
    avgConsumption: parseFloat(avgConsumption.toFixed(2)),
    maxFlowRate: parseFloat(maxFlowRate.toFixed(2)),
    minFlowRate: parseFloat(minFlowRate.toFixed(2)),
    avgFlowRate: parseFloat(avgFlowRate.toFixed(2)),
    totalReadings,
    resetCount,
    statusChanges,
  };
};

/**
 * Seed daily consumption for every non-admin user.
 * @param {{ days?: number, quiet?: boolean, force?: boolean }} options
 */
async function seedConsumptionForAllUsers(options = {}) {
  const days = Math.max(
    7,
    Number(options.days || process.env.SEED_CONSUMPTION_DAYS || 120)
  );
  const quiet = options.quiet === true;
  const force = options.force === true;

  const users = await User.find({ isAdmin: { $ne: true } }).select(
    "_id userName email limit consumption"
  );

  if (users.length === 0) {
    if (!quiet) console.log("⚠️  No users found for consumption seed");
    return { created: 0, skipped: 0, users: 0 };
  }

  const endDate = new Date();
  endDate.setHours(23, 59, 59, 999);
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - (days - 1));
  startDate.setHours(0, 0, 0, 0);

  if (!quiet) {
    console.log(
      `📊 Consumption seed: ${users.length} users, ${days} days (${formatDate(startDate)} → ${formatDate(endDate)})`
    );
  }

  let totalCreated = 0;
  let totalSkipped = 0;

  for (let userIndex = 0; userIndex < users.length; userIndex++) {
    const user = users[userIndex];
    const baseConsumption = user.limit
      ? user.limit * random(0.3, 0.7)
      : random(50, 150);
    const consumptionLimit = user.limit || random(200, 500);
    const hasLeak = userIndex % 3 === 0;
    const leakStartDay = hasLeak
      ? new Date(
          startDate.getTime() +
            randomInt(10, Math.max(11, days - 20)) * 24 * 60 * 60 * 1000
        )
      : null;

    const existing = force
      ? []
      : await Consumption.find({
          userId: user._id,
          date: { $gte: startDate, $lte: endDate },
        })
          .select("date")
          .lean();

    const existingDays = new Set(
      existing.map((r) => formatDate(new Date(r.date)))
    );

    if (force) {
      await Consumption.deleteMany({
        userId: user._id,
        date: { $gte: startDate, $lte: endDate },
      });
    }

    const docs = [];
    const cursor = new Date(startDate);

    while (cursor <= endDate) {
      const key = formatDate(cursor);
      if (!force && existingDays.has(key)) {
        totalSkipped++;
      } else {
        const metrics = generateDailyConsumption(
          baseConsumption,
          new Date(cursor),
          cursor.getDay(),
          cursor.getMonth(),
          userIndex,
          hasLeak,
          leakStartDay
        );
        docs.push({
          userId: user._id,
          date: new Date(cursor),
          ...metrics,
          consumptionLimit,
          isActive: true,
        });
      }
      cursor.setDate(cursor.getDate() + 1);
    }

    if (docs.length) {
      await Consumption.insertMany(docs, { ordered: false });
      totalCreated += docs.length;
    }

    if (!quiet) {
      console.log(
        `   👤 ${user.userName || user.email}: +${docs.length}${hasLeak ? " (leak pattern)" : ""}`
      );
    }
  }

  if (!quiet) {
    console.log(
      `✅ Consumption: created ${totalCreated}, skipped ${totalSkipped}`
    );
  }

  return {
    created: totalCreated,
    skipped: totalSkipped,
    users: users.length,
  };
}

/**
 * Seed recent realtime meter readings for active/testing clients.
 * @param {{ hours?: number, quiet?: boolean, force?: boolean }} options
 */
async function seedRealtimeReadings(options = {}) {
  const hours = Math.max(
    6,
    Number(options.hours || process.env.SEED_REALTIME_HOURS || 48)
  );
  const quiet = options.quiet === true;
  const force = options.force === true;

  const users = await User.find({ isAdmin: { $ne: true } }).select(
    "_id userName email consumption flowRate limit status reset"
  );

  if (users.length === 0) {
    if (!quiet) console.log("⚠️  No users found for realtime seed");
    return { created: 0, users: 0 };
  }

  const end = new Date();
  const start = new Date(end.getTime() - hours * 60 * 60 * 1000);
  const intervalMinutes = 20;
  let totalCreated = 0;

  if (!quiet) {
    console.log(
      `📡 Realtime seed: ${users.length} users, last ${hours}h every ${intervalMinutes}m`
    );
  }

  for (const user of users) {
    if (force) {
      await RealTimeReading.deleteMany({
        userId: user._id,
        readingTime: { $gte: start, $lte: end },
      });
    } else {
      const count = await RealTimeReading.countDocuments({
        userId: user._id,
        readingTime: { $gte: start, $lte: end },
      });
      if (count > 0) {
        if (!quiet) {
          console.log(
            `   ⏭️  ${user.userName || user.email}: already has ${count} readings`
          );
        }
        continue;
      }
    }

    const docs = [];
    let consumption = Math.max(
      5,
      Number(user.consumption) || random(20, 80)
    );
    const limit = Number(user.limit) || random(180, 350);
    let state = user.status !== false;
    const cursor = new Date(start);

    while (cursor <= end) {
      const flowRate = state ? random(8, 55) : random(0, 2);
      if (state) consumption += flowRate * (intervalMinutes / 60) * random(0.4, 1.1);
      if (consumption > limit * 0.95) {
        consumption = random(5, 25);
      }
      // Occasional valve toggle
      if (Math.random() < 0.08) state = !state;

      docs.push({
        userId: user._id,
        consumption: parseFloat(consumption.toFixed(2)),
        flowRate: parseFloat(flowRate.toFixed(2)),
        consumptionLimit: limit,
        reset: false,
        state,
        readingTime: new Date(cursor),
      });

      cursor.setMinutes(cursor.getMinutes() + intervalMinutes);
    }

    if (docs.length) {
      await RealTimeReading.insertMany(docs, { ordered: false });
      totalCreated += docs.length;

      // Keep user snapshot in sync with latest reading
      const last = docs[docs.length - 1];
      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            consumption: last.consumption,
            flowRate: last.flowRate,
            status: last.state,
          },
        }
      );
    }

    if (!quiet) {
      console.log(
        `   📡 ${user.userName || user.email}: +${docs.length} readings`
      );
    }
  }

  if (!quiet) {
    console.log(`✅ Realtime readings created: ${totalCreated}`);
  }

  return { created: totalCreated, users: users.length };
}

module.exports = {
  seedConsumptionForAllUsers,
  seedRealtimeReadings,
  generateDailyConsumption,
};
