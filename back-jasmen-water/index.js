require("dotenv").config();
require("./mongo_connection/mongo");
const express = require("express");
const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const mqtt = require("mqtt");
const socketIo = require("socket.io");
const { sendEmail } = require("./utils/nodeMailr");
const auth = require("./routes/auth");
const user = require("./routes/user");
const setting = require("./routes/setting");
const building = require("./routes/building");
const consumption = require("./routes/consumption");
const adminRoutes = require("./routes/admin");
const User = require("./model/user");
const Consumption = require("./model/consumption");
const RealTimeReading = require("./model/realTimeReading");
const { applyMiddlewares, parseOrigins } = require("./middelwere/middelWares");
const { runFullSeed } = require("./scripts/seedData");

const app = express();
applyMiddlewares(app);

// Health check for Railway / load balancers
app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    env: process.env.NODE_ENV || "development",
    uptime: process.uptime(),
  });
});

let server;

// Railway / most PaaS terminate TLS at the edge — use HTTP by default.
// Set ENABLE_HTTPS=true + SSL_* paths only if you manage certs yourself (e.g. VPS).
if (process.env.ENABLE_HTTPS === "true") {
  try {
    const keyPath =
      process.env.SSL_KEY_PATH ||
      "/etc/letsencrypt/live/jasminewaterflow.com/privkey.pem";
    const certPath =
      process.env.SSL_CERT_PATH ||
      "/etc/letsencrypt/live/jasminewaterflow.com/cert.pem";
    const caPath =
      process.env.SSL_CA_PATH ||
      "/etc/letsencrypt/live/jasminewaterflow.com/chain.pem";

    const credentials = {
      key: fs.readFileSync(keyPath, "utf8"),
      cert: fs.readFileSync(certPath, "utf8"),
      ca: fs.readFileSync(caPath, "utf8"),
    };

    server = https.createServer(credentials, app);
    console.log("HTTPS server created (ENABLE_HTTPS=true)");
  } catch (error) {
    console.error("Failed to load SSL certificates, falling back to HTTP:", error.message);
    server = http.createServer(app);
  }
} else {
  server = http.createServer(app);
  console.log("HTTP server created (TLS handled by platform edge)");
}

const corsOrigins = parseOrigins();

const io = socketIo(server, {
  cors: {
    origin: corsOrigins,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

const waterAppTopic = process.env.MQTT_TOPIC || "WaterApp/Data/+";
const mqttServer = (process.env.MQTT_URL || "").trim();
const mqttEnabled = Boolean(mqttServer);

let client = null;
let userConsumptionData = {};

const handleMqttMessage = async (topic, message) => {
  const userId = topic.split("/")[2];

  if (!userId) {
    console.error("Invalid topic, userId not found:", topic);
    return;
  }

  let data;
  try {
    data = JSON.parse(message.toString());
  } catch (error) {
    console.error("Failed to parse message as JSON:", error);
    return;
  }

  console.log(`Received data for userId ${userId}:`, data);

  userConsumptionData[userId] = {
    userId: userId,
    state: data.state,
    consumption: data.consumption,
    consumptionLimit: data.limit,
    flowRate: data.flowRate,
    reset: data.reset,
  };

  io.to(userId).emit("userConsumptionUpdate", userConsumptionData[userId]);

  try {
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      {
        $set: {
          consumption: data.consumption,
          status: data.state,
          limit: data.limit,
        },
      },
      { new: true }
    );

    if (updatedUser) {
      console.log(`User ${userId} updated successfully`);

      const realTimeReading = new RealTimeReading({
        userId: userId,
        consumption: data.consumption,
        flowRate: data.flowRate,
        consumptionLimit: data.limit,
        reset: data.reset,
        state: data.state,
        readingTime: new Date(),
      });

      await realTimeReading.save();
      console.log(`Real-time reading saved for user ${userId}`);

      const tolerance = 0.01;
      if (
        Math.abs(data.consumption - 80) < tolerance ||
        Math.abs(data.consumption - 100) < tolerance
      ) {
        const subject = `Water Consumption Alert for ${updatedUser.userName}`;
        const text = `Dear ${updatedUser.userName},\n\nYour current consumption has reached ${data.consumption} liters. Please take note.\n\nBest regards,\nWater Management System`;
        try {
          await sendEmail(updatedUser.email, subject, text);
          console.log(`Email sent to ${updatedUser.email} for high consumption`);
        } catch (error) {
          console.error("Failed to send email:", error);
        }
      }
    } else {
      console.error(`User ${userId} not found`);
    }
  } catch (error) {
    console.error("Failed to update user and save real-time reading:", error);
  }
};

if (mqttEnabled) {
  const mqttOptions = {
    rejectUnauthorized: process.env.MQTT_REJECT_UNAUTHORIZED === "true",
  };

  if (process.env.MQTT_USER) mqttOptions.username = process.env.MQTT_USER;
  if (process.env.MQTT_PASS) mqttOptions.password = process.env.MQTT_PASS;
  if (process.env.MQTT_PORT) mqttOptions.port = Number(process.env.MQTT_PORT);

  client = mqtt.connect(mqttServer, mqttOptions);

  client.on("connect", () => {
    console.log("Connected to MQTT broker:", mqttServer);
    client.subscribe(waterAppTopic, (err) => {
      if (err) {
        console.error("Failed to subscribe to topic:", waterAppTopic);
      } else {
        console.log("Subscribed to topic:", waterAppTopic);
      }
    });
  });

  client.on("error", (err) => {
    console.error("MQTT connection error:", err.message);
  });

  client.on("close", () => {
    console.warn("MQTT connection closed");
  });

  client.on("message", handleMqttMessage);
} else {
  console.warn(
    "MQTT_URL is not set — API/Socket.IO will run, but live meter data is disabled. Set MQTT_URL when you have a broker."
  );
}

const processDailyConsumption = async () => {
  try {
    console.log("Starting daily consumption processing...");

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const users = await User.find({}, "_id");

    for (const user of users) {
      try {
        const readings = await RealTimeReading.find({
          userId: user._id,
          readingTime: {
            $gte: yesterday,
            $lt: today,
          },
        }).sort({ readingTime: 1 });

        if (readings.length === 0) {
          console.log(
            `No readings found for user ${user._id} on ${yesterday.toDateString()}`
          );
          continue;
        }

        const consumptions = readings.map((r) => r.consumption);
        const flowRates = readings.map((r) => r.flowRate);

        const dailyConsumption =
          Math.max(...consumptions) - Math.min(...consumptions);
        const maxConsumption = Math.max(...consumptions);
        const minConsumption = Math.min(...consumptions);
        const avgConsumption =
          consumptions.reduce((a, b) => a + b, 0) / consumptions.length;

        const maxFlowRate = Math.max(...flowRates);
        const minFlowRate = Math.min(...flowRates);
        const avgFlowRate =
          flowRates.reduce((a, b) => a + b, 0) / flowRates.length;

        const resetCount = readings.filter((r) => r.reset).length;
        const statusChanges = readings.filter(
          (r, i) => i > 0 && r.state !== readings[i - 1].state
        ).length;

        const existingConsumption = await Consumption.findOne({
          userId: user._id,
          date: yesterday,
        });

        if (existingConsumption) {
          await Consumption.findByIdAndUpdate(existingConsumption._id, {
            dailyConsumption,
            maxConsumption,
            minConsumption,
            avgConsumption,
            maxFlowRate,
            minFlowRate,
            avgFlowRate,
            consumptionLimit: readings[0].consumptionLimit,
            totalReadings: readings.length,
            resetCount,
            statusChanges,
          });
          console.log(
            `Updated daily consumption for user ${user._id} on ${yesterday.toDateString()}`
          );
        } else {
          const dailyConsumptionRecord = new Consumption({
            userId: user._id,
            date: yesterday,
            dailyConsumption,
            maxConsumption,
            minConsumption,
            avgConsumption,
            maxFlowRate,
            minFlowRate,
            avgFlowRate,
            consumptionLimit: readings[0].consumptionLimit,
            totalReadings: readings.length,
            resetCount,
            statusChanges,
          });

          await dailyConsumptionRecord.save();
          console.log(
            `Created daily consumption record for user ${user._id} on ${yesterday.toDateString()}`
          );
        }

        const deleteResult = await RealTimeReading.deleteMany({
          userId: user._id,
          readingTime: {
            $gte: yesterday,
            $lt: today,
          },
        });
        console.log(
          `Deleted ${deleteResult.deletedCount} real-time readings for user ${user._id} after processing ${yesterday.toDateString()}`
        );
      } catch (userError) {
        console.error(`Error processing user ${user._id}:`, userError);
      }
    }

    console.log("Daily consumption processing completed successfully");
  } catch (error) {
    console.error("Error in daily consumption processing:", error);
  }
};

const scheduleDailyProcessing = () => {
  const now = new Date();
  const midnight = new Date();
  midnight.setHours(24, 0, 0, 0);

  const msUntilMidnight = midnight.getTime() - now.getTime();

  console.log(
    `Next daily consumption processing scheduled for: ${midnight.toISOString()}`
  );

  setTimeout(() => {
    processDailyConsumption();
    setInterval(processDailyConsumption, 24 * 60 * 60 * 1000);
  }, msUntilMidnight);
};

scheduleDailyProcessing();

io.on("connection", (socket) => {
  console.log("New admin connected");

  socket.on("viewUserProfile", (userId) => {
    socket.join(userId);

    if (userConsumptionData[userId]) {
      socket.emit("userConsumptionUpdate", userConsumptionData[userId]);
    } else {
      socket.emit("userConsumptionUpdate", { error: "User not found" });
    }
  });

  const publishToMqttByUserId = (data) => {
    const { userId } = data;
    if (!userId) {
      console.error("userId is required in the data:", data);
      return;
    }

    if (!client || !client.connected) {
      console.warn("MQTT not connected — cannot publish for user:", userId);
      return;
    }

    const specificUserTopic = `WaterApp/Data/${userId}`;
    const dataString = JSON.stringify(data);

    client.publish(specificUserTopic, dataString, (err) => {
      if (err) {
        console.error(
          `Failed to publish message to topic ${specificUserTopic}:`,
          err
        );
      } else {
        console.log(`Message sent to topic ${specificUserTopic}:`, dataString);
      }
    });
  };

  socket.on("SendInitialLimit", (data) => {
    publishToMqttByUserId(data);
  });

  socket.on("SendStatusClose", (data) => {
    publishToMqttByUserId(data);
  });

  socket.on("SendInitialReset", (data) => {
    publishToMqttByUserId(data);
  });

  socket.emit("hello", "Socket connected successfully");

  socket.on("disconnect", () => {
    console.log("Admin disconnected");
  });
});

app.use("/auth/v1", auth);
app.use("/user/v1", user);
app.use("/setting/v1", setting);
app.use("/building/v1", building);
app.use("/consumption/v1", consumption);
app.use("/admin/v1", adminRoutes);

const uploadsDir = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(process.cwd(), "uploads");

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

app.use("/uploads", express.static(uploadsDir));

const PORT = process.env.PORT || 3000;

// Auto-seed on start (default ON). Runs FULL relational seed (accounts,
// buildings, settings, consumption, realtime). Idempotent — safe every boot.
// Set SEED_ON_START=false to disable. SEED_FORCE_RELATED=true rewrites related rows.
const shouldSeedOnStart = process.env.SEED_ON_START !== "false";

const waitForMongo = async () => {
  if (mongoose.connection.readyState === 1) return;
  await Promise.race([
    mongoose.connection.asPromise(),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("MongoDB connection timeout")), 45000)
    ),
  ]);
};

const runStartupSeed = async () => {
  await runFullSeed({
    quiet: false,
    enrichExisting: true,
    forceRelated: process.env.SEED_FORCE_RELATED === "true",
  });
};

// Protected one-shot full seed for remote DBs (Railway) when local Atlas IP is blocked.
// POST /admin/seed-full  header: x-seed-secret: <SEED_SECRET>
app.post("/admin/seed-full", async (req, res) => {
  const secret = process.env.SEED_SECRET;
  if (!secret || req.headers["x-seed-secret"] !== secret) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  try {
    await waitForMongo();
    const forceRelated =
      req.query.force === "1" || process.env.SEED_FORCE_RELATED === "true";
    const result = await runFullSeed({
      quiet: true,
      enrichExisting: true,
      forceRelated,
      resetPasswords: req.query.resetPasswords === "1",
    });
    return res.status(200).json({
      ok: true,
      users: result.userCount,
      buildings: result.buildingCount,
      consumptionCreated: result.consumption?.created ?? 0,
      realtimeCreated: result.realtime?.created ?? 0,
      admin: result.accounts?.admin?.email,
    });
  } catch (error) {
    console.error("Remote full seed failed:", error);
    return res.status(500).json({ error: error.message || "Seed failed" });
  }
});

const startServer = async () => {
  try {
    await waitForMongo();
    console.log("MongoDB ready");

    if (shouldSeedOnStart) {
      try {
        await runStartupSeed();
      } catch (seedErr) {
        console.error("Seed on start failed (server will still run):", seedErr.message);
      }
    } else {
      console.log("SEED_ON_START=false — skipping automatic seed");
    }
  } catch (err) {
    console.error("MongoDB not ready:", err.message);
    console.error(
      "Fix: Atlas → Connect → Drivers → copy a NEW mongodb+srv URL into Railway MONGO_URL. " +
        "ENOTFOUND means the cluster hostname is wrong or the cluster was deleted."
    );
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
    console.log(`Uploads directory: ${uploadsDir}`);
    console.log(`CORS origins: ${corsOrigins.join(", ") || "(none set)"}`);
  });
};

startServer();
