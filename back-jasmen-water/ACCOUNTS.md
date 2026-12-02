# Test accounts

On **Railway**, **full relational seeding** runs automatically when the backend starts
(`SEED_ON_START=true` by default): buildings, clients, charges/taxes, consumption,
realtime readings, and admin roles. Safe to re-run (idempotent).

```bash
cd back-jasmen-water
npm run seed:full          # local / one-shot
npm run seed:api           # seed remote Railway via HTTP if Atlas IP blocks you
```

Set `SEED_ON_START=false` on Railway to disable auto-seed.

## Superadmin (full permissions)

| Field | Value |
|---|---|
| Email | `admin@jasmen.com` |
| Password | `Admin@123456` |
| Role | `superadmin` |
| Can | manage users/buildings, settings, **engine tokens**, **create/assign other admins** |

## Staff admin (limited)

| Field | Value |
|---|---|
| Email | `staff@jasmen.com` |
| Password | `Staff@123456` |
| Role | `admin` |
| Can | users, buildings, billing, consumption, dashboard |
| Cannot | `engine:token`, `admins:manage`, `settings:write` |

## Clients (tenants)

Password for all clients: `Client@123456`

| Email | Name | Building | Room |
|---|---|---|---|
| `client1@jasmen.com` | Ahmed Hassan | JSM-A | 101 |
| `client2@jasmen.com` | Sara Mohamed | JSM-A | 202 |
| `client3@jasmen.com` | Omar Ali | JSM-B | 305 |
| `client4@jasmen.com` | Nour Ibrahim | JSM-B | 410 |
| `client5@jasmen.com` … `client14@jasmen.com` | … | JSM-A/B/C/D | … |

## Admin APIs (superadmin)

```http
GET    /admin/v1/permissions
GET    /admin/v1/GetAdmins
POST   /admin/v1/CreateAdmin
PATCH  /admin/v1/UpdateAdmin/:id
POST   /admin/v1/AssignAdminRole
GET    /admin/v1/GetEngineToken/:userId
```

Header: `access_token: <jwt>`

### Create a limited admin

```json
POST /admin/v1/CreateAdmin
{
  "userName": "Ops Admin",
  "email": "ops@jasmen.com",
  "password": "Ops@123456",
  "role": "admin",
  "permissions": [
    "users:read", "users:write",
    "buildings:read", "buildings:write",
    "consumption:read", "billing:write",
    "dashboard:read"
  ]
}
```

### Get meter/engine identity for a client user

```http
GET /admin/v1/GetEngineToken/<userMongoId>
```

Returns `userId`, `mqttTopic` (`WaterApp/Data/<id>`), and signed `engineToken`.
