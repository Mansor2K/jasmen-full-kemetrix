/**
 * Shared seed logic — used by CLI (`npm run seed`) and auto-start on Railway.
 */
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

const DEFAULT_SETTINGS = {
  whatsAppNumber: "201000000000",
  pageLink: "https://jasmen-water.example.com",
  meterPrice: 5,
  Instagram: "https://instagram.com/jasmenwater",
  facebook: "https://facebook.com/jasmenwater",
};

const hashPassword = (plain) => bcrypt.hashSync(plain, bcrypt.genSaltSync(10));

const getAccounts = () => ({
  admin: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  clients: CLIENTS.map((c) => ({
    email: c.email,
    password: CLIENT_PASSWORD,
    userName: c.userName,
    buildingCode: c.buildingCode,
    roomNumber: c.roomNumber,
  })),
  clientPassword: CLIENT_PASSWORD,
});

async function upsertAdmin(resetPasswords) {
  const passwordHash = hashPassword(ADMIN_PASSWORD);
  const existing = await Auth.findOne({
    $or: [{ email: ADMIN_EMAIL }, { SearchEmail: ADMIN_EMAIL }],
  });

  if (existing) {
    existing.isAdmin = true;
    existing.userName = existing.userName || "System Admin";
    if (resetPasswords) {
      existing.password = passwordHash;
      existing.token = "";
    }
    await existing.save();
    return existing;
  }

  return Auth.create({
    userName: "System Admin",
    email: ADMIN_EMAIL,
    SearchEmail: ADMIN_EMAIL,
    password: passwordHash,
    isAdmin: true,
    token: "",
  });
}

async function seedBuildings() {
  const map = {};
  for (const data of BUILDINGS) {
    let building = await Building.findOne({ buildingCode: data.buildingCode });
    if (!building) {
      building = await Building.create(data);
    }
    map[data.buildingCode] = building;
  }
  return map;
}

async function seedClients(buildingsByCode, resetPasswords) {
  const passwordHash = hashPassword(CLIENT_PASSWORD);

  for (const client of CLIENTS) {
    const email = client.email.toLowerCase();
    const building = buildingsByCode[client.buildingCode];
    if (!building) continue;

    let user = await User.findOne({ email });
    if (!user) {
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
    } else if (resetPasswords) {
      user.password = passwordHash;
      await user.save();
    }

    let auth = await Auth.findOne({
      $or: [{ email }, { SearchEmail: email }],
    });

    if (!auth) {
      await Auth.create({
        userName: client.userName,
        email,
        SearchEmail: email,
        password: passwordHash,
        isAdmin: false,
        token: "",
      });
    } else if (!auth.isAdmin && resetPasswords) {
      auth.password = passwordHash;
      auth.token = "";
      await auth.save();
    }
  }
}

async function seedSettings(forceSettings) {
  const existing = await Setting.findOne();
  if (existing && !forceSettings) return existing;
  if (existing && forceSettings) {
    Object.assign(existing, DEFAULT_SETTINGS);
    await existing.save();
    return existing;
  }
  return Setting.create(DEFAULT_SETTINGS);
}

/**
 * Idempotent seed. Safe on every Railway restart.
 * @param {{ resetPasswords?: boolean, forceSettings?: boolean, quiet?: boolean }} options
 */
async function runSeed(options = {}) {
  const resetPasswords =
    options.resetPasswords === true ||
    process.env.SEED_RESET_PASSWORDS === "true";
  const forceSettings = options.forceSettings === true;
  const quiet = options.quiet === true;

  if (!quiet) console.log("🌱 Running database seed...");

  await upsertAdmin(resetPasswords);
  const buildings = await seedBuildings();
  await seedClients(buildings, resetPasswords);
  await seedSettings(forceSettings);

  const accounts = getAccounts();

  if (!quiet) {
    console.log("✅ Seed complete");
    console.log(`   Admin: ${accounts.admin.email} / ${accounts.admin.password}`);
    console.log(
      `   Clients: client1..client4@jasmen.com / ${accounts.clientPassword}`
    );
  }

  return accounts;
}

module.exports = {
  runSeed,
  getAccounts,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  CLIENT_PASSWORD,
  CLIENTS,
  BUILDINGS,
};
