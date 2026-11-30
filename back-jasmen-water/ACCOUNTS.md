# Test accounts

On **Railway**, seeding runs **automatically** when the backend starts
(`SEED_ON_START=true` by default). Safe to re-run — existing emails are skipped.

Manual run (optional):

```bash
cd back-jasmen-water
npm run seed
npm run seed:reset   # reset passwords to defaults below
```

Set on Railway if you want to turn it off: `SEED_ON_START=false`

## Admin

| Field | Value |
|---|---|
| Email | `admin@jasmen.com` |
| Password | `Admin@123456` |

## Clients (tenants)

| Email | Name | Building | Room | Password |
|---|---|---|---|---|
| `client1@jasmen.com` | Ahmed Hassan | JSM-A | 101 | `Client@123456` |
| `client2@jasmen.com` | Sara Mohamed | JSM-A | 202 | `Client@123456` |
| `client3@jasmen.com` | Omar Ali | JSM-B | 305 | `Client@123456` |
| `client4@jasmen.com` | Nour Ibrahim | JSM-B | 410 | `Client@123456` |

Also created: buildings **JSM-A**, **JSM-B**, and default app settings.

## On Railway

After the backend is deployed and `MONGO_URL` is set:

```bash
railway run npm run seed
```

Or open a one-off shell in Railway and run `npm run seed`.
