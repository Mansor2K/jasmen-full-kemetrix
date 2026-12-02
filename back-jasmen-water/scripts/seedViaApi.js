/**
 * Seed production/staging through the HTTP API (bypasses local Atlas IP blocks).
 *
 * Usage:
 *   node scripts/seedViaApi.js
 *   $env:API_BASE="https://jasmen-full-production.up.railway.app"; node scripts/seedViaApi.js
 */
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
require("dotenv").config();

const BASE = (
  process.env.API_BASE ||
  "https://jasmen-full-production.up.railway.app"
).replace(/\/$/, "");

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || "admin@jasmen.com";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "Admin@123456";
const CLIENT_PASSWORD = process.env.SEED_CLIENT_PASSWORD || "Client@123456";
const DAYS = Math.max(30, Number(process.env.SEED_CONSUMPTION_DAYS || 90));
const CONCURRENCY = 8;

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
    charges: [150, 100, 75],
    taxes: [{ value: 10, reason: "Service fee" }],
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
    charges: [200, 120],
    taxes: [{ value: 15, reason: "Maintenance" }],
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
    charges: [80],
    taxes: [{ value: 5, reason: "Late payment" }],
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
    charges: [250, 50, 100],
    taxes: [],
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
    charges: [180, 90],
    taxes: [{ value: 12, reason: "Meter inspection" }],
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
    charges: [110],
    taxes: [],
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
    charges: [300, 150],
    taxes: [{ value: 20, reason: "Over-limit fee" }],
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
    charges: [95, 60],
    taxes: [{ value: 8, reason: "Admin fee" }],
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
    charges: [220, 80, 40],
    taxes: [{ value: 18, reason: "Garden compound fee" }],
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
    charges: [170],
    taxes: [],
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
    charges: [130, 70],
    taxes: [{ value: 7, reason: "Service fee" }],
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
    charges: [400, 150],
    taxes: [{ value: 25, reason: "Commercial surcharge" }],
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
    charges: [210, 90],
    taxes: [],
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
    charges: [100],
    taxes: [{ value: 9, reason: "Inactive meter check" }],
  },
];

const random = (min, max) => Math.random() * (max - min) + min;
const randomInt = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

async function api(method, path, { token, body, formData } = {}) {
  const headers = {};
  if (token) headers.access_token = token;
  let payload = body;
  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: payload,
    });
  } catch (networkErr) {
    const cause = networkErr.cause ? ` (${networkErr.cause.message || networkErr.cause})` : "";
    throw new Error(`Network ${method} ${path}: ${networkErr.message}${cause}`);
  }
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const err = new Error(
      typeof data === "object" && data
        ? data.error || data.message || JSON.stringify(data)
        : text || res.statusText
    );
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

async function mapPool(items, limit, worker) {
  const results = [];
  let i = 0;
  async function run() {
    while (i < items.length) {
      const idx = i++;
      results[idx] = await worker(items[idx], idx);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => run())
  );
  return results;
}

function dailyMetrics(base, dayOfWeek, month) {
  let variation = 1;
  if (dayOfWeek === 0 || dayOfWeek === 6) variation += random(0.1, 0.3);
  if (month >= 5 && month <= 8) variation += random(0.2, 0.4);
  variation += random(-0.15, 0.15);
  const dailyConsumption = Math.max(8, base * variation);
  const avgFlowRate = random(12, 48);
  return {
    dailyConsumption: +dailyConsumption.toFixed(2),
    maxConsumption: +(dailyConsumption * random(1.2, 1.7)).toFixed(2),
    minConsumption: +(dailyConsumption * random(0.3, 0.7)).toFixed(2),
    avgConsumption: +(dailyConsumption * random(0.85, 1.15)).toFixed(2),
    maxFlowRate: +(avgFlowRate * random(1.4, 2.2)).toFixed(2),
    minFlowRate: +(avgFlowRate * random(0.25, 0.7)).toFixed(2),
    avgFlowRate: +avgFlowRate.toFixed(2),
    totalReadings: randomInt(40, 180),
    resetCount: randomInt(0, 3),
    statusChanges: randomInt(4, 28),
  };
}

(async () => {
  console.log(`\n🌐 API seed → ${BASE}\n`);

  const login = await api("POST", "/auth/v1/Login", {
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  const token = login.user?.token || login.token;
  if (!token) throw new Error("Admin login failed — no token");
  console.log("✅ Admin logged in");

  // Settings
  try {
    const settings = await api("GET", "/setting/v1/GetSetting", { token });
    if (!settings || (Array.isArray(settings) && settings.length === 0)) {
      await api("POST", "/setting/v1/AddSetting", {
        token,
        body: {
          whatsAppNumber: "201000000000",
          pageLink: "https://jasmen-water.example.com",
          meterPrice: 5,
          Instagram: "https://instagram.com/jasmenwater",
          facebook: "https://facebook.com/jasmenwater",
        },
      });
      console.log("✅ Settings created");
    } else {
      console.log("⏭️  Settings already present");
    }
  } catch (e) {
    console.warn("⚠️  Settings:", e.message);
  }

  // Buildings
  const existingBuildings = await api("GET", "/building/v1/GetAllBuildings", {
    token,
  });
  const byCode = {};
  for (const b of existingBuildings.buildings || []) {
    if (b.buildingCode) byCode[b.buildingCode] = b;
  }

  for (const b of BUILDINGS) {
    if (byCode[b.buildingCode]) {
      console.log(`⏭️  Building ${b.buildingCode}`);
      continue;
    }
    const form = new FormData();
    Object.entries(b).forEach(([k, v]) => form.append(k, v));
    const created = await api("POST", "/building/v1/AddBuilding", {
      token,
      formData: form,
    });
    byCode[b.buildingCode] = created;
    console.log(`✅ Building ${b.buildingCode}`);
  }

  // Prefer JSM-A for clients that were on A1-1 if JSM-A exists
  if (!byCode["JSM-A"]) {
    const any = Object.values(byCode)[0];
    if (any) byCode["JSM-A"] = any;
  }

  // Users
  const usersPage = await api("GET", "/user/v1/GetAllUser?page=1", { token });
  const usersByEmail = {};
  for (const u of usersPage.users || []) {
    usersByEmail[(u.email || "").toLowerCase()] = u;
  }

  // Pull more pages if needed
  for (let p = 2; p <= (usersPage.totalPages || 1); p++) {
    const page = await api("GET", `/user/v1/GetAllUser?page=${p}`, { token });
    for (const u of page.users || []) {
      usersByEmail[(u.email || "").toLowerCase()] = u;
    }
  }

  for (const client of CLIENTS) {
    const email = client.email.toLowerCase();
    const building = byCode[client.buildingCode];
    if (!building) {
      console.warn(`⚠️  No building ${client.buildingCode} for ${email}`);
      continue;
    }

    let user = usersByEmail[email];
    if (!user) {
      try {
        user = await api(
          "POST",
          `/building/v1/AddUserToBuilding/${building._id}`,
          {
            token,
            body: {
              userName: client.userName,
              email,
              password: CLIENT_PASSWORD,
              mobile: client.mobile,
              roomNumber: client.roomNumber,
              consumption: client.consumption,
              flowRate: client.flowRate,
              limit: client.limit,
              status: client.status,
              charging: client.charges.map((money) => ({ money })),
              tax: client.taxes,
            },
          }
        );
        // API may wrap user
        user = user.user || user;
        usersByEmail[email] = user;
        console.log(`✅ Created ${email}`);
      } catch (e) {
        console.warn(`⚠️  Create ${email}: ${e.message}`);
        continue;
      }
    } else {
      try {
        await api("PATCH", `/user/v1/UpdateUser/${user._id}`, {
          token,
          body: {
            userName: client.userName,
            mobile: client.mobile,
            roomNumber: client.roomNumber,
            limit: client.limit,
            consumption: client.consumption,
            flowRate: client.flowRate,
            status: client.status,
            building: building._id,
          },
        });
        // Extra charges / taxes for thin records
        const chargeCount = Array.isArray(user.charging)
          ? user.charging.length
          : 0;
        if (chargeCount < 2) {
          for (const money of client.charges.slice(0, 2)) {
            try {
              await api("POST", `/user/v1/AddChargeToUser/${user._id}`, {
                token,
                body: { money },
              });
            } catch (_) {
              /* ignore */
            }
          }
        }
        if (
          (!user.tax || user.tax.length === 0) &&
          client.taxes.length > 0
        ) {
          for (const tax of client.taxes) {
            try {
              await api("POST", `/user/v1/AddTaxToUser/${user._id}`, {
                token,
                body: tax,
              });
            } catch (_) {
              /* ignore */
            }
          }
        }
        console.log(`✅ Updated ${email}`);
      } catch (e) {
        console.warn(`⚠️  Update ${email}: ${e.message}`);
      }
    }
  }

  // Refresh users list for consumption
  const allUsers = [];
  const first = await api("GET", "/user/v1/GetAllUser?page=1", { token });
  allUsers.push(...(first.users || []));
  for (let p = 2; p <= (first.totalPages || 1); p++) {
    const page = await api("GET", `/user/v1/GetAllUser?page=${p}`, { token });
    allUsers.push(...(page.users || []));
  }
  console.log(`\n👥 Users for consumption seed: ${allUsers.length}`);

  const jobs = [];
  for (let ui = 0; ui < allUsers.length; ui++) {
    const user = allUsers[ui];
    const base = (user.limit || 200) * random(0.25, 0.55);
    const limit = user.limit || 200;
    for (let d = DAYS - 1; d >= 0; d--) {
      const date = new Date();
      date.setHours(12, 0, 0, 0);
      date.setDate(date.getDate() - d);
      const metrics = dailyMetrics(base, date.getDay(), date.getMonth());
      jobs.push({
        userId: user._id,
        date: date.toISOString(),
        ...metrics,
        consumptionLimit: limit,
        label: user.email,
      });
    }
  }

  console.log(`📈 Posting ${jobs.length} consumption records...\n`);
  let created = 0;
  let skipped = 0;
  let failed = 0;

  await mapPool(jobs, CONCURRENCY, async (job) => {
    try {
      await api("POST", "/consumption/v1/AddConsumption", {
        token,
        body: {
          userId: job.userId,
          date: job.date,
          dailyConsumption: job.dailyConsumption,
          maxConsumption: job.maxConsumption,
          minConsumption: job.minConsumption,
          avgConsumption: job.avgConsumption,
          maxFlowRate: job.maxFlowRate,
          minFlowRate: job.minFlowRate,
          avgFlowRate: job.avgFlowRate,
          consumptionLimit: job.consumptionLimit,
          totalReadings: job.totalReadings,
          resetCount: job.resetCount,
          statusChanges: job.statusChanges,
        },
      });
      created++;
    } catch (e) {
      if (
        e.status === 400 &&
        String(e.message || "").toLowerCase().includes("already exists")
      ) {
        skipped++;
      } else {
        failed++;
        if (failed < 8) {
          console.warn(`⚠️  consumption fail: ${e.message}`);
        }
      }
    }
    const done = created + skipped + failed;
    if (done % 200 === 0) {
      console.log(`   … ${done}/${jobs.length}`);
    }
  });

  console.log("\n" + "=".repeat(56));
  console.log("✨ API SEED COMPLETE");
  console.log(`   Users: ${allUsers.length}`);
  console.log(`   Buildings: ${Object.keys(byCode).length}`);
  console.log(`   Consumption created: ${created}`);
  console.log(`   Consumption skipped: ${skipped}`);
  console.log(`   Consumption failed: ${failed}`);
  console.log(`   Admin: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  console.log(`   Clients: client1..client14@jasmen.com / ${CLIENT_PASSWORD}`);
  console.log("=".repeat(56) + "\n");
})().catch((err) => {
  console.error("\n❌ API seed failed:", err.message || err);
  process.exit(1);
});
