/**
 * Shared seed logic — used by CLI (`npm run seed` / `seed:full`) and auto-start on Railway.
 */
const bcrypt = require("bcryptjs");
const Auth = require("../model/auth");
const User = require("../model/user");
const Building = require("../model/building");
const Setting = require("../model/settings");
const {
  ROLES,
  SUPERADMIN_PERMISSIONS,
  LIMITED_ADMIN_PERMISSIONS,
} = require("../utils/permissions");

const ADMIN_EMAIL = (
  process.env.SEED_ADMIN_EMAIL || "admin@jasmen.com"
).toLowerCase();
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "Admin@123456";
const STAFF_ADMIN_EMAIL = (
  process.env.SEED_STAFF_ADMIN_EMAIL || "staff@jasmen.com"
).toLowerCase();
const STAFF_ADMIN_PASSWORD =
  process.env.SEED_STAFF_ADMIN_PASSWORD || "Staff@123456";
const CLIENT_PASSWORD = process.env.SEED_CLIENT_PASSWORD || "Client@123456";

const BUILDINGS = [
  {
    buildingName: "Jasmen Tower A",
    buildingAddress: "Nasr City, Cairo, Egypt",
    buildingCode: "JSM-A",
    buildingDescription: "Main residential tower — demo building",
  },
  {
    buildingName: "Jasmen Tower B",
    buildingAddress: "Dokki, Giza, Egypt",
    buildingCode: "JSM-B",
    buildingDescription: "Secondary residential tower — demo building",
  },
  {
    buildingName: "Jasmen Garden Compound",
    buildingAddress: "New Cairo, Egypt",
    buildingCode: "JSM-C",
    buildingDescription: "Garden compound with family units",
  },
  {
    buildingName: "Jasmen Business Hub",
    buildingAddress: "Smart Village, Giza, Egypt",
    buildingCode: "JSM-D",
    buildingDescription: "Office / mixed-use demo building",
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
    flowRate: 22,
    status: true,
    charging: [{ money: 150 }, { money: 100 }, { money: 75 }],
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
    flowRate: 18,
    status: true,
    charging: [{ money: 200 }, { money: 120 }],
    tax: [{ value: 15, reason: "Maintenance" }],
  },
  {
    userName: "Omar Ali",
    email: "client3@jasmen.com",
    mobile: "01000000003",
    roomNumber: 305,
    buildingCode: "JSM-B",
    limit: 180,
    consumption: 30,
    flowRate: 0,
    status: false,
    charging: [{ money: 80 }],
    tax: [{ value: 5, reason: "Late payment" }],
  },
  {
    userName: "Nour Ibrahim",
    email: "client4@jasmen.com",
    mobile: "01000000004",
    roomNumber: 410,
    buildingCode: "JSM-B",
    limit: 300,
    consumption: 120,
    flowRate: 35,
    status: true,
    charging: [{ money: 250 }, { money: 50 }, { money: 100 }],
    tax: [],
  },
  {
    userName: "Youssef Kamal",
    email: "client5@jasmen.com",
    mobile: "01000000005",
    roomNumber: 112,
    buildingCode: "JSM-A",
    limit: 220,
    consumption: 95,
    flowRate: 28,
    status: true,
    charging: [{ money: 180 }, { money: 90 }],
    tax: [{ value: 12, reason: "Meter inspection" }],
  },
  {
    userName: "Mona Adel",
    email: "client6@jasmen.com",
    mobile: "01000000006",
    roomNumber: 215,
    buildingCode: "JSM-A",
    limit: 190,
    consumption: 55,
    flowRate: 14,
    status: true,
    charging: [{ money: 110 }],
    tax: [],
  },
  {
    userName: "Karim Fathy",
    email: "client7@jasmen.com",
    mobile: "01000000007",
    roomNumber: 308,
    buildingCode: "JSM-B",
    limit: 260,
    consumption: 140,
    flowRate: 40,
    status: true,
    charging: [{ money: 300 }, { money: 150 }],
    tax: [{ value: 20, reason: "Over-limit fee" }],
  },
  {
    userName: "Hana Magdy",
    email: "client8@jasmen.com",
    mobile: "01000000008",
    roomNumber: 501,
    buildingCode: "JSM-B",
    limit: 210,
    consumption: 70,
    flowRate: 12,
    status: false,
    charging: [{ money: 95 }, { money: 60 }],
    tax: [{ value: 8, reason: "Admin fee" }],
  },
  {
    userName: "Tamer Nabil",
    email: "client9@jasmen.com",
    mobile: "01000000009",
    roomNumber: 12,
    buildingCode: "JSM-C",
    limit: 280,
    consumption: 160,
    flowRate: 32,
    status: true,
    charging: [{ money: 220 }, { money: 80 }, { money: 40 }],
    tax: [{ value: 18, reason: "Garden compound fee" }],
  },
  {
    userName: "Laila Samir",
    email: "client10@jasmen.com",
    mobile: "01000000010",
    roomNumber: 24,
    buildingCode: "JSM-C",
    limit: 240,
    consumption: 88,
    flowRate: 20,
    status: true,
    charging: [{ money: 170 }],
    tax: [],
  },
  {
    userName: "Mostafa Hany",
    email: "client11@jasmen.com",
    mobile: "01000000011",
    roomNumber: 36,
    buildingCode: "JSM-C",
    limit: 200,
    consumption: 42,
    flowRate: 9,
    status: true,
    charging: [{ money: 130 }, { money: 70 }],
    tax: [{ value: 7, reason: "Service fee" }],
  },
  {
    userName: "Dina Ashraf",
    email: "client12@jasmen.com",
    mobile: "01000000012",
    roomNumber: 101,
    buildingCode: "JSM-D",
    limit: 320,
    consumption: 200,
    flowRate: 48,
    status: true,
    charging: [{ money: 400 }, { money: 150 }],
    tax: [{ value: 25, reason: "Commercial surcharge" }],
  },
  {
    userName: "Rami Zaki",
    email: "client13@jasmen.com",
    mobile: "01000000013",
    roomNumber: 205,
    buildingCode: "JSM-D",
    limit: 290,
    consumption: 110,
    flowRate: 26,
    status: true,
    charging: [{ money: 210 }, { money: 90 }],
    tax: [],
  },
  {
    userName: "Farah Lotfy",
    email: "client14@jasmen.com",
    mobile: "01000000014",
    roomNumber: 312,
    buildingCode: "JSM-D",
    limit: 230,
    consumption: 65,
    flowRate: 0,
    status: false,
    charging: [{ money: 100 }],
    tax: [{ value: 9, reason: "Inactive meter check" }],
  },
];

const DEFAULT_SETTINGS = {
  whatsAppNumber: "201000000000",
  pageLink: "https://jasmen-water.example.com",
  meterPrice: 5,
  Instagram: "https://instagram.com/jasmenwater",
  facebook: "https://facebook.com/jasmenwater",
};

const TAX_REASONS = [
  "Service fee",
  "Maintenance",
  "Late payment",
  "Meter inspection",
  "Over-limit fee",
  "Admin fee",
];

const hashPassword = (plain) => bcrypt.hashSync(plain, bcrypt.genSaltSync(10));

const randomMoney = () => Math.round((50 + Math.random() * 250) / 5) * 5;
const randomTaxValue = () => Math.round(5 + Math.random() * 20);

const fakeCharging = (count = 2) =>
  Array.from({ length: count }, () => ({ money: randomMoney() }));

const fakeTax = (count = 1) =>
  Array.from({ length: count }, () => ({
    value: randomTaxValue(),
    reason: TAX_REASONS[Math.floor(Math.random() * TAX_REASONS.length)],
  }));

const getAccounts = () => ({
  admin: {
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    role: ROLES.SUPERADMIN,
    note: "Full permissions including engine token + assign admins",
  },
  staffAdmin: {
    email: STAFF_ADMIN_EMAIL,
    password: STAFF_ADMIN_PASSWORD,
    role: ROLES.ADMIN,
    note: "Limited admin — no engine token / cannot manage other admins",
  },
  clients: CLIENTS.map((c) => ({
    email: c.email,
    password: CLIENT_PASSWORD,
    userName: c.userName,
    buildingCode: c.buildingCode,
    roomNumber: c.roomNumber,
  })),
  clientPassword: CLIENT_PASSWORD,
});

async function upsertAuthAdmin({
  email,
  password,
  userName,
  role,
  permissions,
  resetPasswords,
}) {
  const passwordHash = hashPassword(password);
  const existing = await Auth.findOne({
    $or: [{ email }, { SearchEmail: email }],
  });

  if (existing) {
    const roleChanged = existing.role !== role;
    const permsChanged =
      JSON.stringify([...(existing.permissions || [])].sort()) !==
      JSON.stringify([...(permissions || [])].sort());

    existing.isAdmin = true;
    existing.role = role;
    existing.permissions = permissions;
    existing.userName = existing.userName || userName;
    if (resetPasswords) {
      existing.password = passwordHash;
      existing.token = "";
    } else if (roleChanged || permsChanged) {
      // Force re-login only when claims actually change
      existing.token = "";
    }
    await existing.save();
    return existing;
  }

  return Auth.create({
    userName,
    email,
    SearchEmail: email,
    password: passwordHash,
    isAdmin: true,
    role,
    permissions,
    token: "",
  });
}

async function upsertAdmin(resetPasswords) {
  const superAdmin = await upsertAuthAdmin({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    userName: "System Super Admin",
    role: ROLES.SUPERADMIN,
    permissions: [...SUPERADMIN_PERMISSIONS],
    resetPasswords,
  });

  const staffAdmin = await upsertAuthAdmin({
    email: STAFF_ADMIN_EMAIL,
    password: STAFF_ADMIN_PASSWORD,
    userName: "Staff Admin",
    role: ROLES.ADMIN,
    permissions: [...LIMITED_ADMIN_PERMISSIONS],
    resetPasswords,
  });

  return { superAdmin, staffAdmin };
}

async function seedBuildings() {
  const map = {};
  for (const data of BUILDINGS) {
    let building = await Building.findOne({ buildingCode: data.buildingCode });
    if (!building) {
      building = await Building.create(data);
    } else {
      // Keep descriptive fields fresh for demo buildings
      building.buildingName = data.buildingName;
      building.buildingAddress = data.buildingAddress;
      building.buildingDescription = data.buildingDescription;
      await building.save();
    }
    map[data.buildingCode] = building;
  }
  return map;
}

async function seedClients(buildingsByCode, resetPasswords, enrichExisting) {
  const passwordHash = hashPassword(CLIENT_PASSWORD);
  let created = 0;
  let updated = 0;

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
        flowRate: client.flowRate ?? 0,
        status: client.status,
        reset: false,
        charging: client.charging || [],
        tax: client.tax || [],
      });
      created++;
    } else {
      if (resetPasswords) user.password = passwordHash;
      if (enrichExisting) {
        user.userName = client.userName;
        user.mobile = client.mobile;
        user.roomNumber = client.roomNumber;
        user.building = building._id;
        user.limit = client.limit;
        user.consumption = client.consumption;
        user.flowRate = client.flowRate ?? 0;
        user.status = client.status;
        if (!user.charging || user.charging.length === 0) {
          user.charging = client.charging || fakeCharging(2);
        }
        if (!user.tax || user.tax.length === 0) {
          user.tax = client.tax || [];
        }
      }
      await user.save();
      updated++;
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
        role: ROLES.CLIENT,
        permissions: [],
        token: "",
      });
    } else if (!auth.isAdmin && (resetPasswords || enrichExisting)) {
      if (resetPasswords) {
        auth.password = passwordHash;
        auth.token = "";
      }
      auth.userName = client.userName;
      auth.role = ROLES.CLIENT;
      auth.permissions = [];
      await auth.save();
    }
  }

  return { created, updated };
}

/**
 * Fill missing relational fields for ANY existing non-admin user in the DB
 * (including users created manually in the app).
 */
async function enrichAllExistingUsers(buildingsByCode) {
  const buildingList = Object.values(buildingsByCode);
  if (buildingList.length === 0) return { enriched: 0 };

  const users = await User.find({ isAdmin: { $ne: true } });
  let enriched = 0;

  for (let i = 0; i < users.length; i++) {
    const user = users[i];
    let changed = false;

    if (!user.building) {
      user.building = buildingList[i % buildingList.length]._id;
      changed = true;
    }

    if (user.limit == null || user.limit === 0) {
      user.limit = 180 + (i % 8) * 20;
      changed = true;
    }

    if (user.consumption == null) {
      user.consumption = Math.round(user.limit * (0.2 + (i % 5) * 0.1));
      changed = true;
    }

    if (user.flowRate == null) {
      user.flowRate = user.status ? 10 + (i % 6) * 5 : 0;
      changed = true;
    }

    if (!Array.isArray(user.charging) || user.charging.length === 0) {
      user.charging = fakeCharging(2 + (i % 3));
      changed = true;
    }

    if (!Array.isArray(user.tax)) {
      user.tax = [];
      changed = true;
    } else if (user.tax.length === 0 && i % 2 === 0) {
      user.tax = fakeTax(1 + (i % 2));
      changed = true;
    }

    if (!user.mobile) {
      user.mobile = `0101${String(1000000 + i).slice(-7)}`;
      changed = true;
    }

    if (user.roomNumber == null) {
      user.roomNumber = 100 + i;
      changed = true;
    }

    // Ensure Auth login record exists for every User
    const email = (user.email || "").toLowerCase();
    if (email) {
      const auth = await Auth.findOne({
        $or: [{ email }, { SearchEmail: email }],
      });
      if (!auth) {
        await Auth.create({
          userName: user.userName || "Client",
          email,
          SearchEmail: email,
          password: user.password || hashPassword(CLIENT_PASSWORD),
          isAdmin: false,
          role: ROLES.CLIENT,
          permissions: [],
          token: "",
        });
        changed = true;
      }
    }

    if (changed) {
      await user.save();
      enriched++;
    }
  }

  return { enriched };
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
 * Idempotent base seed (accounts, buildings, settings).
 * @param {{ resetPasswords?: boolean, forceSettings?: boolean, enrichExisting?: boolean, quiet?: boolean }} options
 */
async function runSeed(options = {}) {
  const resetPasswords =
    options.resetPasswords === true ||
    process.env.SEED_RESET_PASSWORDS === "true";
  const forceSettings = options.forceSettings === true;
  const enrichExisting =
    options.enrichExisting === true ||
    process.env.SEED_ENRICH_EXISTING === "true";
  const quiet = options.quiet === true;

  if (!quiet) console.log("🌱 Running database seed...");

  await upsertAdmin(resetPasswords);
  const buildings = await seedBuildings();
  const clientStats = await seedClients(
    buildings,
    resetPasswords,
    enrichExisting
  );
  const enrichStats = await enrichAllExistingUsers(buildings);
  await seedSettings(forceSettings);

  const accounts = getAccounts();
  const userCount = await User.countDocuments({ isAdmin: { $ne: true } });
  const buildingCount = await Building.countDocuments();

  if (!quiet) {
    console.log("✅ Base seed complete");
    console.log(`   Buildings: ${buildingCount}`);
    console.log(
      `   Clients: ${userCount} (created ${clientStats.created}, updated ${clientStats.updated}, enriched ${enrichStats.enriched})`
    );
    console.log(
      `   Superadmin: ${accounts.admin.email} / ${accounts.admin.password}`
    );
    console.log(
      `   Staff admin: ${accounts.staffAdmin.email} / ${accounts.staffAdmin.password}`
    );
    console.log(
      `   Clients login: client1..client14@jasmen.com / ${accounts.clientPassword}`
    );
  }

  return {
    accounts,
    buildings,
    clientStats,
    enrichStats,
    userCount,
    buildingCount,
  };
}

/**
 * Full demo seed: base data + consumption history + realtime readings.
 */
async function runFullSeed(options = {}) {
  const quiet = options.quiet === true;
  const {
    seedConsumptionForAllUsers,
    seedRealtimeReadings,
  } = require("./seedRelatedData");

  const base = await runSeed({
    ...options,
    enrichExisting: true,
  });

  if (!quiet) console.log("\n📈 Seeding related consumption + realtime data...");

  const consumption = await seedConsumptionForAllUsers({
    days: options.days,
    force: options.forceRelated === true,
    quiet,
  });
  const realtime = await seedRealtimeReadings({
    hours: options.hours,
    force: options.forceRelated === true,
    quiet,
  });

  if (!quiet) {
    console.log("\n✨ Full seed finished");
    console.log(
      `   Consumption records: ${consumption.created} (skipped ${consumption.skipped})`
    );
    console.log(`   Realtime readings: ${realtime.created}`);
  }

  return { ...base, consumption, realtime };
}

module.exports = {
  runSeed,
  runFullSeed,
  getAccounts,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  STAFF_ADMIN_EMAIL,
  STAFF_ADMIN_PASSWORD,
  CLIENT_PASSWORD,
  CLIENTS,
  BUILDINGS,
};
