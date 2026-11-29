/**
 * Initial seed data for Jasmen Water.
 * Safe to re-run — skips records that already exist (by email / buildingCode).
 *
 * Usage:
 *   npm run seed
 *   npm run seed -- --force-settings   # overwrite default settings if present
 *
 * Override credentials via env (optional):
 *   SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD
 *   SEED_CLIENT_PASSWORD
 */
require("dotenv").config();
require("../mongo_connection/mongo");

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Auth = require("../model/auth");
const User = require("../model/user");
const Building = require("../model/building");
const Setting = require("../model/settings");

const ADMIN_EMAIL = (
  process.env.SEED_ADMIN_EMAIL || "admin@jasmen.com"
).toLowerCase();
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "Admin@123456";
const CLIENT_PASSWORD = process.env.SEED_CLIENT_PASSWORD || "Client@123456";

const forceSettings = process.argv.includes("--force-settings");

const hashPassword = (plain) => bcrypt.hashSync(plain, bcrypt.genSaltSync(10));

const waitForDb = async () => {
  if (mongoose.connection.readyState === 1) return;
  await mongoose.connection.asPromise();
};

const upsertAdmin = async () => {
  const existing = await Auth.findOne({
    $or: [{ email: ADMIN_EMAIL }, { SearchEmail: ADMIN_EMAIL }],
  });

  if (existing) {
    if (!existing.isAdmin) {
      existing.isAdmin = true;
      await existing.save();
      console.log(`   🔄 Updated existing account to admin: ${ADMIN_EMAIL}`);
    } else {
      console.log(`   ⏭️  Admin already exists: ${ADMIN_EMAIL}`);
    }
    return { created: false, email: ADMIN_EMAIL, password: ADMIN_PASSWORD };
  }

  await Auth.create({
    userName: "System Admin",
    email: ADMIN_EMAIL,
    SearchEmail: ADMIN_EMAIL,
    password: hashPassword(ADMIN_PASSWORD),
    isAdmin: true,
    token: "",
  });

  console.log(`   ✅ Created admin: ${ADMIN_EMAIL}`);
  return { created: true, email: ADMIN_EMAIL, password: ADMIN_PASSWORD };
};

const BUILDINGS = [
  {
    buildingName: "Jasmen Tower A",
    buildingAddress: "Cairo, Egypt",
    buildingCode: "JSM-A",
    buildingDescription: "Main residential tower — demo building",
  },
  {
    buildingName: "Jasmen Tower B",
    buildingAddress: "Giza, Egypt",
    buildingCode: "JSM-B",
    buildingDescription: "Secondary residential tower — demo building",
  },
];

const seedBuildings = async () => {
  const map = {};

  for (const data of BUILDINGS) {
    let building = await Building.findOne({ buildingCode: data.buildingCode });
    if (building) {
      console.log(`   ⏭️  Building already exists: ${data.buildingCode}`);
    } else {
      building = await Building.create(data);
      console.log(`   ✅ Created building: ${data.buildingName} (${data.buildingCode})`);
    }
    map[data.buildingCode] = building;
  }

  return map;
};

const CLIENTS = [
  {
    userName: "Ahmed Hassan",
    email: "client1@jasmen.com",
    mobile: "01000000001",
    roomNumber: 101,
    buildingCode: "JSM-A",
    limit: 200,
    consumption: 45,
    status: true,
    charging: [{ money: 150 }, { money: 100 }],
    tax: [{ value: 10, reason: "Service fee" }],
  },
  {
    userName: "Sara Mohamed",
    email: "client2@jasmen.com",
    mobile: "01000000002",
    roomNumber: 202,
    buildingCode: "JSM-A",
    limit: 250,
    consumption: 80,
    status: true,
    charging: [{ money: 200 }],
    tax: [],
  },
  {
    userName: "Omar Ali",
    email: "client3@jasmen.com",
    mobile: "01000000003",
    roomNumber: 305,
    buildingCode: "JSM-B",
    limit: 180,
    consumption: 30,
    status: false,
    charging: [{ money: 80 }],
    tax: [{ value: 5, reason: "Maintenance" }],
  },
  {
    userName: "Nour Ibrahim",
    email: "client4@jasmen.com",
    mobile: "01000000004",
    roomNumber: 410,
    buildingCode: "JSM-B",
    limit: 300,
    consumption: 120,
    status: true,
    charging: [{ money: 250 }, { money: 50 }],
    tax: [],
  },
];

const seedClients = async (buildingsByCode) => {
  const created = [];

  for (const client of CLIENTS) {
    const email = client.email.toLowerCase();
    const building = buildingsByCode[client.buildingCode];

    if (!building) {
      console.log(`   ⚠️  Skip ${email}: building ${client.buildingCode} missing`);
      continue;
    }

    const existingUser = await User.findOne({ email });
    const existingAuth = await Auth.findOne({
      $or: [{ email }, { SearchEmail: email }],
    });

    if (existingUser && existingAuth) {
      console.log(`   ⏭️  Client already exists: ${email}`);
      created.push({ email, password: CLIENT_PASSWORD, skipped: true });
      continue;
    }

    const passwordHash = hashPassword(CLIENT_PASSWORD);

    if (!existingUser) {
      await User.create({
        userName: client.userName,
        email,
        SearchEmail: email,
        password: passwordHash,
        isAdmin: false,
        mobile: client.mobile,
        roomNumber: client.roomNumber,
        building: building._id,
        limit: client.limit,
        consumption: client.consumption,
        flowRate: 0,
        status: client.status,
        reset: false,
        charging: client.charging || [],
        tax: client.tax || [],
      });
    }

    if (!existingAuth) {
      await Auth.create({
        userName: client.userName,
        email,
        SearchEmail: email,
        password: passwordHash,
        isAdmin: false,
        token: "",
      });
    } else if (existingAuth.isAdmin) {
      console.log(
        `   ⚠️  Auth ${email} is admin — left as-is (User record still created if missing)`
      );
    }

    console.log(`   ✅ Created client: ${client.userName} <${email}> → ${client.buildingCode}`);
    created.push({ email, password: CLIENT_PASSWORD, skipped: false });
  }

  return created;
};

const DEFAULT_SETTINGS = {
  whatsAppNumber: "201000000000",
  pageLink: "https://jasminewaterflow.com",
  meterPrice: 5,
  Instagram: "https://instagram.com/jasmenwater",
  facebook: "https://facebook.com/jasmenwater",
};

const seedSettings = async () => {
  const existing = await Setting.findOne();

  if (existing && !forceSettings) {
    console.log("   ⏭️  Settings already exist (use --force-settings to overwrite)");
    return existing;
  }

  if (existing && forceSettings) {
    Object.assign(existing, DEFAULT_SETTINGS);
    await existing.save();
    console.log("   🔄 Updated default settings");
    return existing;
  }

  const created = await Setting.create(DEFAULT_SETTINGS);
  console.log("   ✅ Created default settings");
  return created;
};

const seed = async () => {
  try {
    console.log("\n🌱 Jasmen Water — seeding starter data...\n");
    await waitForDb();
    console.log("📦 Database connected\n");

    console.log("👤 Admins");
    const admin = await upsertAdmin();

    console.log("\n🏢 Buildings");
    const buildings = await seedBuildings();

    console.log("\n👥 Clients");
    const clients = await seedClients(buildings);

    console.log("\n⚙️  Settings");
    await seedSettings();

    console.log("\n" + "=".repeat(56));
    console.log("✨ Seed complete — login credentials");
    console.log("=".repeat(56));
    console.log("\nADMIN (dashboard):");
    console.log(`   Email:    ${admin.email}`);
    console.log(`   Password: ${admin.password}`);
    console.log("\nCLIENTS (tenant accounts):");
    console.log(`   Password for all: ${CLIENT_PASSWORD}`);
    for (const c of CLIENTS) {
      console.log(`   - ${c.email}  (${c.userName}, ${c.buildingCode} room ${c.roomNumber})`);
    }
    console.log("\nNext steps:");
    console.log("   1. Log in as admin in the frontend");
    console.log("   2. Optional: npm run seed:consumption  (demo charts)");
    console.log("   3. Change passwords before sharing with real users");
    console.log("=".repeat(56) + "\n");

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("\n❌ Seed failed:", error);
    try {
      await mongoose.connection.close();
    } catch (_) {
      /* ignore */
    }
    process.exit(1);
  }
};

seed();
