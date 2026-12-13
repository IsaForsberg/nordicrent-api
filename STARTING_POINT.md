# Starting point: from the MySQL course to API v2

This project builds on my final project from the course *Databashantering MySQL* (submitted 2026-11-19). That version is saved as the git tag **`v1-mysql`**, so it can always be compared with the current code:

```bash
git checkout v1-mysql      # look at v1
git checkout main          # back to v2
git diff --stat v1-mysql main
```

API v2 was built in the same repository, step by step, from 2026-11-27 to 2026-12-06 (38 commits after the tag).

---

## 1. What existed before (v1, tag `v1-mysql`)

### Database (reused as it was)

- **MySQL** (`database/setup.sql`, `seed.sql`, `queries.sql`): 6 tables in 3NF (`customers`, `categories`, `depots`, `equipment`, `bookings`, `booking_lines`), foreign keys with `ON DELETE RESTRICT`, `CHECK` constraints, soft delete for equipment (`status = 'retired'`) and anonymization for customers (`deleted_at`).
- **Application user** `nordicrent_app_user` with only the privileges the routes needed. No privileges at all on `customers`, no `DELETE` anywhere.
- **MongoDB** (`nordicrent_docs.reports`): condition reports as documents, `checklist` saved as an object (`{ "hull": true, "skirt": false }`).
- `DATABASE_TESTS.md`: the database tests from the MySQL course (constraints, transactions, privileges).

### API (one file, `src/server.js`, 7 routes + health)

| v1 route | What it did |
|---|---|
| `GET /api/health` | `{ "status": "ok" }` |
| `GET /api/equipment` | all equipment, also retired, as database column names (`equipment_id`, `model_name`, `current_daily_price` …) |
| `POST /api/equipment` | ids for category and depot, client sent `purchase_date`, answered `201 { "equipment_id": … }` |
| `PUT /api/equipment/:id` | full update, `200 { "updated": true }` |
| `DELETE /api/equipment/:id` | soft delete (`retired`), `200` with a body; a rented item gave `404` |
| `POST /api/bookings` | booking + booking lines in one transaction, overlap check with a buffer day, price copied from `equipment` |
| `POST /api/reports` | checked the item in MySQL, saved the report in MongoDB |
| `GET /api/reports/equipment/:id` | the item's reports, newest first, with MongoDB's `_id` |

### Code structure

- Everything in `server.js`: Express setup, routes, validation calls, error handling, start.
- **One class:** `EquipmentRepository` (SQL for equipment, pool passed in through the constructor).
- `src/validation.js`: `positiveId`, `validEquipment`, `validBooking`, `validReport`, returning only `true`/`false`.
- `dbFailure(error, res)`: mapped MySQL error codes to `409`/`400`/`500`.
- Errors as `{ "error": "text" }`, no error codes. `try/catch` in every route.

### Known weaknesses in v1 (from the final check 2026-11-19)

- `validDate` accepted dates that do not exist, for example `2026-02-31` (→ `500` from MySQL).
- `pool.getConnection()` was outside `try` in the booking route.
- No `SELECT … FOR UPDATE`: two bookings of the same item at the same moment could both pass the overlap check.
- `package.json` had `"main": "index.js"` and no `start` script. Port `3007`.
- No frontend, no API documentation, no Postman files.

---

## 2. What I implemented in API v2

### The 15 routes in the contract

| # | Route | v1 → v2 |
|---:|---|---|
| 1 | `GET /api/health` | kept |
| 2 | `GET /api/equipment` | **improved:** API field names (`id`, `name`, `category`, `depot`, `dailyRate`, `status`), retired items hidden, filters `status`/`category`/`depot` and `sort` with a whitelist |
| 3 | `GET /api/equipment/:id` | **new** |
| 4 | `POST /api/equipment` | **improved:** category and depot as names (looked up in the service), `purchase_date` set by the server, `201` + `Location` + the whole object |
| 5 | `PUT /api/equipment/:id` | **improved:** all five fields required, returns the updated object, `409 EQUIPMENT_RENTED` rules |
| 6 | `PATCH /api/equipment/:id` | **new:** partial update with the same validator (`partial`) |
| 7 | `DELETE /api/equipment/:id` | **improved:** `204 No Content`, a rented item gives `409` instead of `404` |
| 8 | `GET /api/categories` | **new** |
| 9 | `GET /api/depots` | **new** |
| 10 | `GET /api/bookings` | **new** |
| 11 | `GET /api/bookings/:id` | **new** |
| 12 | `POST /api/bookings` | **rebuilt:** moved to `BookingRepository`, `FOR UPDATE` on the items and `FOR SHARE` on the overlap check, checks that the customer is not anonymized, `400`/`409` with error codes, `201` + `Location` |
| 13 | `PATCH /api/bookings/:id/status` | **new:** only `confirmed → active/cancelled` and `active → returned`, the items' status changes in the same transaction |
| 14 | `POST /api/reports` | **improved:** `checklist` as a list of strings, limits on lengths, returns the report with `id` |
| 15 | `GET /api/reports/equipment/:id` | **improved:** `_id` → `id` (`toApiReport`), through `ReportService`, old v1 reports shown through an adapter |

So 7 routes were reused and improved, 8 are new.

### Structure: route → service → repository

`server.js` (≈200 lines with all routes) was split up:

| Folder | Files | Responsibility |
|---|---|---|
| `src/server.js` | | reads `.env`, checks MySQL and MongoDB, starts the port |
| `src/app.js` | `createApp(...)` | Express, JSON parser (16 kB), creates repositories/services (dependency injection), routers, frontend, Swagger UI, 404, error handler |
| `src/routes/` | `equipment`, `lookup`, `booking`, `report` | HTTP only: read `req`, call the service, set status and headers |
| `src/services/` | `EquipmentService`, `BookingService`, `ReportService` | business rules (names → ids, status rules, `404`/`409`) |
| `src/repositories/` | `EquipmentRepository`, `LookupRepository`, `BookingRepository`, `ReportRepository` | SQL and MongoDB, nothing about HTTP |
| `src/validators/` | `equipment`, `booking`, `report` | `validate*Body` / `validateEquipmentQuery`, throw `400` with a code |
| `src/utils/` | `ApiError`, `parseId`, `requireJsonBody`, `toApiEquipment`, `toApiBooking`, `toApiReport` | small shared helpers, database row → API JSON |
| `src/middleware/` | `asyncRoute`, `errorHandler` | async errors to one place, one error format |

v1 had one class. v2 has **seven** (four repositories, three services). Categories and depots have no service on purpose, see the README section *Categories and depots: no service layer*.

### Error handling

- Same format everywhere: `{ "error": { "code": "...", "message": "..." } }`.
- `ApiError` + `asyncRoute` + one `errorHandler` replace `try/catch` in every route and `dbFailure` (removed).
- New: `413` (body larger than 16 kB), `415` (not `application/json`), `400 INVALID_JSON`, `404 NOT_FOUND` for unknown routes, `500` without internal details.

### The weaknesses from v1, fixed

| v1 | v2 |
|---|---|
| `2026-02-31` accepted | real calendar check in `bookingValidator.js` → `400` |
| `getConnection()` outside `try` | the whole transaction inside `try`, `rollback` in `catch`, `release` in `finally` |
| no lock against parallel bookings | `SELECT … FOR UPDATE` on the items (and on the booking in `changeStatus`), `FOR SHARE` on the overlap check so it reads the latest committed bookings (test DB2-04) |
| `main: index.js`, no `start`, port 3007 | `main: src/server.js`, `npm start`, port `3000` (from `PORT`) |
| `validation.js` with true/false | removed, replaced by `validators/` with error codes |

### Database changes

- `setup.sql`: `UPDATE` on `bookings` (route 13) and the column privilege `SELECT (customer_id, deleted_at)` on `customers`, so the API can check the customer but never read personal data. Tested in `DATABASE_TESTS_V2.md`.
- `seed.sql`: 9 categories instead of 4 (ids 1–4 keep their meaning) and items 13–22, so filters and dropdowns have something to show. No new tables or columns.
- MongoDB: unchanged. Old reports are not rebuilt, `toApiReport` converts them when they are read.

### New files and documentation

- `public/`: the ready-made frontend from the assignment, served with `express.static`. My change: category and depot are dropdowns filled from routes 8–9 (`// NordicRent change:` in `public/app.js`).
- `docs/openapi.yaml`: OpenAPI 3.0.3, all 15 routes with schemas, shown with Swagger UI at `/api-docs` (`swagger-ui-express`, `yamljs`).
- `postman/`: my exported collection and environment.
- `README.md`: rewritten for v2 (installation, environment variables, routes, own rules, architecture, error handling, transactions).
- `MANUAL_CHECKS.md`: what Postman and Swagger UI actually returned.
- `DATABASE_TESTS_V2.md`: the new privileges and the booking status transaction, tested in MySQL.
- `.env.example`: port `3000`.

### Own rules that differ from the assignment text

Described with reasons in the README, *Own rules and decisions*:

- `quantity` must be `1` (each row in `equipment` is one physical item).
- A booking must be at least one day (`endDate` after `startDate`).
- `missingId` in Postman is `999999`, since `4294967295` is larger than a signed `INT` and gives `400 INVALID_ID`.
