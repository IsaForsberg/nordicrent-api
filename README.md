# NordicRent API v3

Backend for NordicRent, a Scandinavian startup that rents out outdoor equipment (kayaks, tents, bikes, skis) from depots in several cities. Customers book equipment for a date range, pick it up at a depot and return it. Staff write condition reports for the equipment.

The backend consists of:
- a normalized **MySQL** database (customers, depots, categories, equipment, bookings, booking lines)
- a **REST API** in **Node.js/Express** with 15 routes, built as route → service → repository
- a **MongoDB** collection for condition reports
- the ready-made NordicRent frontend in `public/`, served by the same server
- API documentation in `docs/openapi.yaml`, shown with **Swagger UI** on `/api-docs`

> Final project in the course *API Development & REST API*, Backend Web Developer (YH). It builds on the final project from the course *Databashantering MySQL* (tag `v1-mysql`). What existed before and what was added in v2 is described in [`STARTING_POINT.md`](STARTING_POINT.md).

> **v3** adds automated tests in the course *Unit testing, TDD & Jest*. The API works the same as in v2, except for three small error-handling improvements. See [`STARTING_POINT_V3.md`](STARTING_POINT_V3.md), [`TEST_PLAN.md`](TEST_PLAN.md) and [`TDD_LOG.md`](TDD_LOG.md).

---

## Contents

1. [Quick start](#quick-start)
2. [Tech stack](#tech-stack)
3. [Installation](#installation)
4. [Database settings](#database-settings)
5. [Environment variables](#environment-variables)
6. [Starting, stopping and hosting](#starting-stopping-and-hosting)
7. [Troubleshooting](#troubleshooting)
8. [Setting up and resetting the database](#setting-up-and-resetting-the-database)
9. [API overview](#api-overview)
10. [Own rules and decisions](#own-rules-and-decisions)
11. [Example requests (curl)](#example-requests-curl)
12. [Architecture](#architecture)
13. [Error handling](#error-handling)
14. [Transaction design](#transaction-design)
15. [Frontend](#frontend)
16. [API documentation (OpenAPI and Swagger UI)](#api-documentation-openapi-and-swagger-ui)
17. [Postman](#postman)
18. [Automated tests](#automated-tests)
19. [Manual checks and database tests](#manual-checks-and-database-tests)
20. [Database design](#database-design)
21. [SQL queries](#sql-queries)
22. [MySQL vs MongoDB](#mysql-vs-mongodb)
23. [Security](#security)

---

## Quick start

For someone who already has Node.js, MySQL and MongoDB running:

```bash
git clone https://github.com/IsaForsberg/nordicrent-api.git
cd nordicrent-api
npm install
cp .env.example .env
mysql -u root -p < database/setup.sql
mysql -u root -p < database/seed.sql
npm start
```

Then open:

| Address | What |
|---|---|
| http://localhost:3000/api/health | the API answers `{ "status": "ok" }` |
| http://localhost:3000/ | the frontend (equipment list, add, edit, delete) |
| http://localhost:3000/api-docs | Swagger UI with all 15 routes |

Each step is explained in detail below.

## Tech stack

| Part | Used for |
|---|---|
| **Node.js** (20 LTS or newer, developed on 24) | runs the server |
| **Express 4** | routing, JSON parsing, static files |
| **MySQL** (developed on 9.7) + **mysql2/promise** | the relational data: customers, depots, categories, equipment, bookings, booking lines |
| **MongoDB Community Server** (developed on 9.0) + **mongodb** driver | condition reports (`nordicrent_docs.condition_reports`) |
| **dotenv** | reads the settings from `.env` into `process.env` |
| **swagger-ui-express** + **yamljs** | shows `docs/openapi.yaml` as Swagger UI on `/api-docs` |
| **Postman** | manual API calls (collection and environment in `postman/`) |
| **Jest** + **Supertest** | automated unit and HTTP tests (only for development) |

The code is JavaScript with CommonJS (`require` / `module.exports`). v2 was only verified manually, see [Manual checks](#manual-checks-and-database-tests). v3 adds automated tests, see [Automated tests](#automated-tests).

## Installation

The project runs on **Windows, macOS and Linux**. The commands below are written for a bash/zsh terminal (macOS, Linux, Git Bash or WSL on Windows). Where Windows PowerShell needs a different command, it is shown separately.

### 1. Prerequisites

| Program | Version | Check with |
|---|---|---|
| **Git** | any recent | `git --version` |
| **Node.js** (includes npm) | 20 LTS or newer | `node -v` |
| **MySQL Server** | 8.4 or newer (developed on 9.7) | `mysql --version` |
| **MongoDB Community Server** | developed on 9.0 | `mongod --version` |
| **Postman** | any recent (desktop app) | – |

MySQL must listen on port **3306** and MongoDB on port **27017** (the default ports). Choose **one** of the options below to install them.

#### Option A: install directly on the computer

**Windows** (with `winget` in PowerShell, or download the installers from nodejs.org, dev.mysql.com and mongodb.com):

```powershell
winget install Git.Git
winget install OpenJS.NodeJS.LTS
winget install Oracle.MySQL
winget install MongoDB.Server
```

- Choose a root password in the MySQL installer and let both MySQL and MongoDB run as Windows services (the default), so they start automatically.
- If `mysql` is not found in the terminal, add MySQL's `bin` folder to `PATH` (e.g. `C:\Program Files\MySQL\MySQL Server 9.x\bin`), or run the SQL files from MySQL Workbench / a database client instead.
- Open a new terminal after the installation so the new `PATH` is used.

**macOS** (with [Homebrew](https://brew.sh)):

```bash
brew install git node mysql
brew tap mongodb/brew
brew install mongodb-community
brew services start mysql
brew services start mongodb-community
mysql_secure_installation   # set a root password
```

**Linux** (Ubuntu/Debian):

```bash
sudo apt update
sudo apt install git nodejs npm mysql-server
sudo systemctl enable --now mysql
```

- If the distribution's Node.js is older than version 20, install Node.js from [nodejs.org](https://nodejs.org) or with [nvm](https://github.com/nvm-sh/nvm) instead.
- MongoDB is not in the default Ubuntu/Debian repositories. Follow the official guide at [mongodb.com/docs/manual/administration/install-on-linux](https://www.mongodb.com/docs/manual/administration/install-on-linux/), then start it with `sudo systemctl enable --now mongod`.
- On other distributions (Fedora, Arch …) use the distribution's package manager for Git and Node.js, and Option B below for the databases.
- On Ubuntu/Debian, root logs in to MySQL with `sudo mysql` instead of `mysql -u root -p`.

#### Option B: run the databases in containers (same on all systems)

With [Docker Desktop](https://www.docker.com/products/docker-desktop/) or [Podman](https://podman.io) installed, MySQL and MongoDB can be started the same way on Windows, macOS and Linux. Git and Node.js are still installed as in Option A. Replace `docker` with `podman` if you use Podman.

```bash
docker run -d --name mysql -p 127.0.0.1:3306:3306 -e MYSQL_ROOT_PASSWORD=choose-a-root-password mysql:9
docker run -d --name mongo -p 127.0.0.1:27017:27017 mongo
```

`-p 127.0.0.1:…` means the databases can only be reached from your own computer. After a restart of the computer, start the containers again with `docker start mysql mongo`.

### 2. Get the code and install the packages

Same on all systems:

```bash
git clone https://github.com/IsaForsberg/nordicrent-api.git
cd nordicrent-api
npm install
```

(If you got the project as a ZIP file: unpack it, open a terminal in the folder and run `npm install`. `node_modules/` is not included in the ZIP.)

### 3. Create `.env`

```bash
# macOS / Linux / Git Bash
cp .env.example .env
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

The values in `.env.example` work as they are with the local setup. See [Environment variables](#environment-variables).

### 4. Create the database

Create the database, the application user and the sample data, see [Setting up and resetting the database](#setting-up-and-resetting-the-database).

### 5. Start the API

```bash
npm start
```

See [Starting, stopping and hosting](#starting-stopping-and-hosting).

## Database settings

- **Database:** `nordicrent_api` (MySQL, created by `database/setup.sql`).
- **Application user:** the API never connects as root. `setup.sql` creates `nordicrent_app_user` with only the privileges the 15 routes need:

  | Table | Privileges | Used by |
  |---|---|---|
  | `equipment` | `SELECT`, `INSERT`, `UPDATE` | equipment routes, the booking transaction (lock + status), the report check. Delete = status `retired`, so no `DELETE`. |
  | `categories`, `depots` | `SELECT` | `GET /api/categories`, `GET /api/depots`, name → id lookups |
  | `bookings` | `SELECT`, `INSERT`, `UPDATE` | booking routes (`UPDATE` for `PATCH …/status`) |
  | `booking_lines` | `SELECT`, `INSERT` | booking routes |
  | `customers` | `SELECT (customer_id, deleted_at)` only | checks that the customer exists and is not anonymized. The API can never read names, emails or phone numbers. |

  No table has `DELETE`, and the user has no `DROP`, `ALTER` or `GRANT`.

- **Password:** `12345` is a local development password, written in both `setup.sql` and `.env.example`. Change it in both places before any real installation.
- **Host `'%'` instead of `'127.0.0.1'`:** the user is created as `'nordicrent_app_user'@'%'`. During development MySQL runs in a Podman container, and inside the container the API's connection does not come from `127.0.0.1` but from the host machine's network address. With `'127.0.0.1'` the login failed (`Access denied for user 'nordicrent_app_user'@'<the host machine's network address>'`). `'%'` means *from any host*, not *anyone*: the password is still required and the privileges above still apply. It works both with a container and with MySQL installed directly. In a real installation the MySQL port should only be exposed locally (`-p 127.0.0.1:3306:3306`) and the password should be strong.
- **`DB_HOST=127.0.0.1`** in `.env` is the address the API connects *to* (MySQL on the same machine). It is not the same thing as the host part of the user.

## Environment variables

Copy `.env.example` to `.env`. `.env` is in `.gitignore` and is never committed or included in the ZIP.

| Variable | Example | Meaning |
|---|---|---|
| `DB_HOST` | `127.0.0.1` | MySQL server |
| `DB_PORT` | `3306` | MySQL port |
| `DB_NAME` | `nordicrent_api` | database created by `setup.sql` |
| `DB_USER` | `nordicrent_app_user` | the application user (not root) |
| `DB_PASSWORD` | `12345` | local development password, see [Database settings](#database-settings) |
| `MONGO_URI` | `mongodb://127.0.0.1:27017` | MongoDB server |
| `MONGO_DB` | `nordicrent_docs` | MongoDB database for condition reports |
| `PORT` | `3000` | port the API listens on (`process.env.PORT`) |

`src/config/db.js`, `src/config/mongo.js` and `src/server.js` read the values with `process.env`. If a variable is missing, `DB_HOST`, `DB_PORT`, `DB_NAME`, `MONGO_URI`, `MONGO_DB` and `PORT` fall back to the values above. `DB_USER` and `DB_PASSWORD` have **no** fallback: a password should never be written in the code.

## Starting, stopping and hosting

MySQL and MongoDB must be running before the API starts.

```bash
npm start
```

(`npm start` runs `node src/server.js` and works the same on Windows, macOS and Linux.)

**What happens at start** (`src/server.js`):

1. `dotenv` reads `.env`.
2. `createApp()` builds the Express app (routes, frontend, Swagger UI, error handling).
3. `start()` checks both databases: `SELECT 1` against MySQL, then `connectMongo()`.
4. Only if both work, `app.listen(PORT)` starts the server and prints:

```
NordicRent API is running at http://localhost:3000/api/health
```

If one of the databases is not reachable, the API does **not** start. It prints `Startup failed: <error code>`, closes the connections and exits, instead of running with only one database. See [Troubleshooting](#troubleshooting).

Stop the API with **Ctrl+C** in the terminal. After a change in the code or in `docs/openapi.yaml`, stop and start it again (there is no automatic restart).

### Base address

| | Address |
|---|---|
| API base URL | `http://localhost:3000/api` |
| Swagger UI | `http://localhost:3000/api-docs` |
| Frontend | `http://localhost:3000/` |
| Postman `baseUrl` | `http://localhost:3000` (without `/api`, the requests add it) |

### Hosting: Node as the server

The project is hosted **locally**. No separate web server (Apache, nginx) is needed: Node itself is the HTTP server. `app.listen(PORT)` in `server.js` opens the port, and the same Node process answers three kinds of requests from the **same origin** (`http://localhost:3000`):

- `/api/...` → the API routes (JSON)
- `/api-docs` → Swagger UI
- everything else → files from `public/` (the frontend), or `404 NOT_FOUND` in JSON

Because the frontend and the API come from the same origin, the frontend can call `fetch('/api/equipment')` without a host name, and no CORS configuration is needed.

**Another port:** set `PORT` in `.env` (e.g. `PORT=3100`), restart, and also change `baseUrl` in the Postman environment and `servers` at the top of `docs/openapi.yaml` (otherwise *Try it out* in Swagger UI calls port 3000).

## Troubleshooting

**When the API does not start**, read the line after `Startup failed:` in the terminal.

| Message | Cause | Fix |
|---|---|---|
| `ECONNREFUSED` | MySQL is not running, or not on `DB_HOST`/`DB_PORT` | Start MySQL (`brew services start mysql`, `sudo systemctl start mysql`, the Windows service, or `docker start mysql`). Check the port in `.env`. |
| `ER_ACCESS_DENIED_ERROR` | wrong user or password, `.env` is missing, or the user does not exist | Check that `.env` exists (`cp .env.example .env`) and that `DB_USER`/`DB_PASSWORD` match `setup.sql`. Run `setup.sql` again as root. |
| `ER_BAD_DB_ERROR` | the database `nordicrent_api` does not exist | Run `database/setup.sql` and `database/seed.sql`. |
| a MongoDB message such as `connect ECONNREFUSED 127.0.0.1:27017` (after about 30 seconds) | MongoDB is not running | Start MongoDB (`brew services start mongodb-community`, `sudo systemctl start mongod`, the Windows service, or `docker start mongo`). The 30 seconds is the MongoDB driver waiting for the server before it gives up. |
| `Error: listen EADDRINUSE: address already in use :::3000` | another program already uses port 3000 (often an old API process in another terminal) | Stop the old process with Ctrl+C, or choose another `PORT` in `.env`. |

**When the API runs but a request fails:**

| Symptom | Cause | Fix |
|---|---|---|
| `500 INTERNAL_ERROR` | an unexpected error. The client never sees the details. | Look in the **terminal** where the API runs: the full error is logged there (`NordicRent unexpected error: …`). |
| `500` and `ER_TABLEACCESS_DENIED_ERROR` / `ER_COLUMNACCESS_DENIED_ERROR` in the terminal | the application user lacks a privilege | Run `setup.sql` again (it recreates the user with the right `GRANT`s), then `seed.sql`. |
| `500` and `MongoDB is not connected` in the terminal | MongoDB was stopped after the API started | Start MongoDB and restart the API. |
| `404 NOT_FOUND` "Route not found" | the URL or method does not exist (e.g. a typo, `/api/equipments`, or `PATCH` on a route that only has `GET`) | Compare with the [route table](#the-15-routes) or Swagger UI. |
| `415 UNSUPPORTED_MEDIA_TYPE` | POST/PUT/PATCH without `Content-Type: application/json` | In Postman: Body → raw → **JSON**. In curl: `-H "Content-Type: application/json"`. |
| Postman shows `{{baseUrl}}` in red / the request goes nowhere | no environment selected | Choose `NordicRent Local` in the top right corner. |
| The frontend shows an empty list or an error | the API is not running, or the page was opened as a file | Start the API and open `http://localhost:3000/` (not `public/index.html` directly). DevTools → Network shows each call and its status. |
| Swagger UI shows an old version of the documentation | `openapi.yaml` is read once at start | Restart the API. |

**Check the databases directly:**

```bash
# Can the application user log in, and does it see the tables?
mysql -h 127.0.0.1 -u nordicrent_app_user -p nordicrent_api -e "SHOW TABLES;"
# Is MongoDB running?
mongosh --eval "db.runCommand({ ping: 1 })"
```

## Setting up and resetting the database

Run both files **as root** (or another admin user), in this order:

1. `database/setup.sql`: drops and recreates the database `nordicrent_api`, creates all tables and constraints, and creates the application user with its privileges.
2. `database/seed.sql`: inserts the sample data (3 depots, 9 categories, 8 customers, 22 equipment items, 16 bookings, 22 booking lines).

For example from the terminal, in the project folder:

```bash
# macOS / Linux / Git Bash (MySQL installed directly)
mysql -u root -p < database/setup.sql
mysql -u root -p < database/seed.sql
```

```powershell
# Windows PowerShell (PowerShell does not support "<", so the file is piped in)
Get-Content database\setup.sql | mysql -u root -p
Get-Content database\seed.sql | mysql -u root -p
```

```bash
# MySQL in a container (Option B), bash
docker exec -i mysql mysql -u root -pchoose-a-root-password < database/setup.sql
docker exec -i mysql mysql -u root -pchoose-a-root-password < database/seed.sql
```

```powershell
# MySQL in a container (Option B), Windows PowerShell
Get-Content database\setup.sql | docker exec -i mysql mysql -u root -pchoose-a-root-password
Get-Content database\seed.sql | docker exec -i mysql mysql -u root -pchoose-a-root-password
```

(or open the files in a database client, e.g. MySQL Workbench or the Database Client extension in VS Code, connect as root to `127.0.0.1:3306` and run them there).

**Resetting:** run the same two files again. `setup.sql` starts with `DROP DATABASE IF EXISTS`, so `setup.sql` → `seed.sql` always gives the same starting point, with the same IDs. Run this before testing, since Postman, the frontend, the tests in `DATABASE_TESTS.md` / `DATABASE_TESTS_V2.md` and the transactions in `queries.sql` add and change rows. The MongoDB collection is not reset by these files (MongoDB creates the database and the collection automatically on the first `POST /api/reports`).

**Useful rows in the sample data:**

| Row | Why it is useful for testing |
|---|---|
| equipment 1, 2, 3 | available kayaks, good for bookings and reports |
| equipment 4 | `rented` (on active booking 12): `PUT` with `"status": "available"` and `DELETE` give `409` |
| equipment 8 | `maintenance`: booking it gives `409 EQUIPMENT_UNAVAILABLE` |
| equipment 12 | `retired`: `GET /api/equipment/12` gives `404`, but its old reports can still be read |
| customer 8 | anonymized: booking with `customerId: 8` gives `400 INVALID_CUSTOMER` |
| `999999` | an id that does not exist (`404`), used as `missingId` in Postman |

The sample data in `database/seed.sql` was generated with the help of an AI tool. I designed the structure of the data myself and gave clear instructions about what it should contain: how many depots, categories, equipment items and customers, how the bookings should be spread across the customers (one customer with four bookings, one with three, several with two, some with one) and which bookings should be finished, ongoing or planned. I then went through the data, ran it against the database and verified that it matches what I asked for.

For API v2 the categories were made more specific (for example `Single kayak` / `Double kayak` and `2-person tent` / `4-person tent` instead of just `Kayak` and `Tent`), and ten items (13–22) were added so that every category has equipment. Category ids 1–4 keep their old meaning, so the existing bookings are unchanged.

---

## API overview

All routes start with `/api`, take and return JSON, and use the same error format. The only response without a body is `DELETE` (`204 No Content`).

### The 15 routes

| # | Method | Endpoint | What it does | Success |
|---:|---|---|---|---|
| 1 | GET | `/api/health` | shows that the API is running | `200` `{ "status": "ok" }` |
| 2 | GET | `/api/equipment` | lists equipment (not retired), with optional filters and sorting | `200` array |
| 3 | GET | `/api/equipment/:id` | one item | `200` object |
| 4 | POST | `/api/equipment` | creates an item | `201` + `Location` + object |
| 5 | PUT | `/api/equipment/:id` | replaces all five editable fields | `200` object |
| 6 | PATCH | `/api/equipment/:id` | changes only the fields that are sent | `200` object |
| 7 | DELETE | `/api/equipment/:id` | retires the item (soft delete) | `204`, no body |
| 8 | GET | `/api/categories` | lists categories | `200` array |
| 9 | GET | `/api/depots` | lists depots | `200` array |
| 10 | GET | `/api/bookings` | lists bookings with status and items | `200` array |
| 11 | GET | `/api/bookings/:id` | one booking with its items | `200` object |
| 12 | POST | `/api/bookings` | creates a booking in a transaction | `201` + `Location` + object |
| 13 | PATCH | `/api/bookings/:id/status` | changes the booking status (pick up, cancel, return) | `200` object |
| 14 | POST | `/api/reports` | saves a condition report in MongoDB | `201` + object |
| 15 | GET | `/api/reports/equipment/:id` | the reports for one item, newest first | `200` array |

The full description of every route (parameters, bodies, all responses) is in Swagger UI on `/api-docs`.

### Equipment

```json
{
  "id": 1,
  "name": "Prijon Kodiak",
  "category": "Single kayak",
  "depot": "NordicRent Centrum, Umeå",
  "dailyRate": 350,
  "status": "available"
}
```

The API uses other names than the database. `toApiEquipment` (`src/utils/toApiEquipment.js`) translates each row:

| API field | MySQL | Note |
|---|---|---|
| `id` | `equipment.equipment_id` | set by the server, never sent by the client |
| `name` | `equipment.model_name` | 1–80 characters (after trimming spaces) |
| `category` | `categories.name` (JOIN) | must be an existing category name, see [`GET /api/categories`](#categories-and-depots) |
| `depot` | `CONCAT(depots.name, ', ', depots.city)` (JOIN) | must be an existing depot, see [`GET /api/depots`](#categories-and-depots) |
| `dailyRate` | `equipment.daily_price` (`DECIMAL(7,2)`) | a number > 0, at most 99999.99, at most two decimals. `mysql2` returns `DECIMAL` as text (`"350.00"`), so it is converted with `Number()`. |
| `status` | `equipment.status` | `available` → `available`. `rented`, `maintenance` → `unavailable`. See [Own rules](#own-rules-and-decisions). |

- **POST and PUT** need all five fields: `name`, `category`, `depot`, `dailyRate`, `status`.
- **PATCH** needs at least one of them. The fields that are not sent keep their value.
- **Unknown fields** (for example `id` or `price`) give `400`.

**Filters and sorting on `GET /api/equipment`** (all optional, can be combined):

| Query | Allowed values | Example |
|---|---|---|
| `status` | `available`, `unavailable` | `?status=available` |
| `category` | a category name | `?category=Single kayak` |
| `depot` | a depot name as in the list | `?depot=NordicRent Centrum, Umeå` |
| `sort` | `name`, `dailyRate`, `-dailyRate` (most expensive first) | `?sort=-dailyRate` |

Without `sort` the list is ordered by city, then price. Any other `status` or `sort` value gives `400`. An unknown category or depot gives `200 []`: the request is valid, there is just nothing that matches. Note: MySQL's collation is accent-insensitive, so `Åsnes` is sorted as if it started with `A`.

### Categories and depots

```json
[{ "id": 1, "name": "Single kayak" }, { "id": 2, "name": "Electric bike" }]
[{ "id": 1, "name": "NordicRent Centrum, Umeå" }]
```

A depot's `name` is `"<depot name>, <city>"`: the same text that the equipment list shows and that `?depot=` and the equipment body accept. Only the city would not be enough, since one city could have several depots.

### Bookings

```json
{
  "id": 17,
  "customerId": 1,
  "startDate": "2027-03-01",
  "endDate": "2027-03-04",
  "status": "confirmed",
  "items": [{ "equipmentId": 1, "quantity": 1 }, { "equipmentId": 2, "quantity": 1 }]
}
```

- **POST body:** `customerId`, `startDate`, `endDate`, `items` (1–10 items, each `{ "equipmentId": …, "quantity": 1 }`). The server sets `id` and `status` (`confirmed`).
- **Dates** are `YYYY-MM-DD` and must be real days (`2026-02-31` → `400`). `endDate` must be after `startDate`.
- **PATCH status body:** `{ "status": "active" }`, `"cancelled"` or `"returned"`, see [allowed status changes](#own-rules-and-decisions).
- In MySQL a booking is one row in `bookings` + one row per item in `booking_lines`. `toApiBooking` puts them together into one object.

### Condition reports

```json
{
  "id": "6754a1f0c2e4b5a7d8e9f012",
  "equipmentId": 1,
  "notes": "Small scratch on the hull",
  "checklist": ["hull", "paddle", "spray skirt"],
  "damageFlag": false,
  "createdAt": "2026-12-06T14:03:11.512Z"
}
```

- **POST body:** `equipmentId`, `notes` (1–1000 characters), `checklist` (1–20 texts, each 1–100 characters), `damageFlag` (`true`/`false`). The server sets `id` and `createdAt`.
- MongoDB's `_id` (an `ObjectId`) is returned as `id` (a string), see `toApiReport`.

### Error format and status codes

Every error has the same JSON format, whatever caused it:

```json
{ "error": { "code": "EQUIPMENT_NOT_FOUND", "message": "Equipment not found" } }
```

| Status | When | Codes |
|---|---|---|
| `400` | invalid id in the URL, malformed URL, invalid or missing fields, unknown fields, malformed JSON, unknown name/customer/item in the body | `INVALID_ID`, `INVALID_URL`, `VALIDATION_ERROR`, `INVALID_JSON`, `INVALID_CATEGORY`, `INVALID_DEPOT`, `INVALID_CUSTOMER`, `INVALID_EQUIPMENT`, `DB_INVALID_INPUT` |
| `404` | the resource in the URL does not exist (or is retired), or the route does not exist | `EQUIPMENT_NOT_FOUND`, `BOOKING_NOT_FOUND`, `NOT_FOUND` |
| `409` | a real conflict with the current state of the data | `EQUIPMENT_RENTED`, `EQUIPMENT_UNAVAILABLE`, `BOOKING_CONFLICT`, `INVALID_STATUS_TRANSITION`, `DB_CONFLICT` |
| `413` | the JSON body is larger than 16 kB | `BODY_TOO_LARGE` |
| `415` | POST/PUT/PATCH without `Content-Type: application/json`, or with an unsupported charset | `UNSUPPORTED_MEDIA_TYPE` |
| `500` | an unexpected error (the details are only logged in the terminal) | `INTERNAL_ERROR` |

**400 or 404?** `404` is about the resource **in the URL** (`/api/equipment/999999`). If the body points to something that does not exist (`"category": "Spaceship"`, `"customerId": 999`), the client sent invalid data, so it is `400`.

---

## Own rules and decisions

The assignment gives a contract, but some rules depend on my database and my business rules. These are my choices and why. Rules that **differ from the assignment's text** are marked ⚠.

### Equipment

| Rule | Why |
|---|---|
| **DELETE retires the item** (status `retired`, the row is kept). A retired item is never shown: not in the list, and `GET /api/equipment/:id` gives `404`. | Old bookings point to the item (`booking_lines.equipment_id`, `ON DELETE RESTRICT`), and the totals are calculated from those rows. Deleting it would break the booking history. The application user has no `DELETE` privilege at all. |
| **Four statuses in the database, two in the API.** `available` → `available`; `rented` and `maintenance` → `unavailable`. | The frontend and the contract only know two values. The database needs four for the booking logic: `rented` (out with a customer) and `maintenance` (staff took it out of use) mean different things. |
| **The client's `unavailable` is saved as `maintenance`.** The client can never set `rented`. | Only a booking can make an item `rented` (pick-up) or end it (return), see `PATCH /api/bookings/:id/status`. |
| **A rented item:** `"status": "available"` → `409 EQUIPMENT_RENTED`. `"status": "unavailable"` → the other fields are updated, the status stays `rented`. `DELETE` → `409 EQUIPMENT_RENTED`. | The item is physically with a customer. The frontend always sends `status` on PUT, so changing only the price of a rented item must not turn it into `maintenance`. |
| **`purchase_date` is set to today** (`CURRENT_DATE`) on POST and is never changed or shown. | The column is `NOT NULL` in my database but is not part of the contract. An item that is added to the system is bought at about that time. |
| **Category and depot are sent as names**, and the service looks up the ids. An unknown name → `400 INVALID_CATEGORY` / `INVALID_DEPOT`. | The contract uses readable names. Only the service can ask the database whether a name exists, so it is not done in the validator. |

### Bookings

| Rule | Why |
|---|---|
| ⚠ **`quantity` must be `1`.** Two kayaks = two items. The assignment says "positive quantities". | Each row in `equipment` is one physical item with its own id, see [One row per physical item](#one-row-per-physical-item-no-quantity-column). `quantity: 2` would not say *which* item. `UNIQUE (booking_id, equipment_id)` stops the same item twice. |
| ⚠ **At least one day:** `endDate` must be after `startDate`. The assignment allows the same day. | The rent is per day (`daily_price`) and the columns are `DATE`, without time. A booking from 1 March to 1 March would be zero days. |
| **Buffer day:** an item is not free again until the day after its return day. | Staff need a day to check the item before the next customer. Same rule as v1 (`<=`/`>=` in the overlap check). |
| **An anonymized customer cannot book** → `400 INVALID_CUSTOMER`. | The customer was removed for GDPR reasons, see [Customer deletion policy](#customer-deletion-policy). |
| **Retired or unknown item** → `400 INVALID_EQUIPMENT`. **Item in `maintenance`** → `409 EQUIPMENT_UNAVAILABLE`. **Dates overlap another `confirmed`/`active` booking** → `409 BOOKING_CONFLICT`. | `400`: the body points to something that does not exist. `409`: the item exists, but its current state stops the booking. |
| An item that is `rented` now **can** be booked for later dates. | It will be back by then. Whether the dates are free is decided by the overlap check, not by today's status. |
| **Max 10 items per booking.** | Each item is a query inside the transaction, so a huge list would hold the locks for a long time. |

**Allowed status changes** (`PATCH /api/bookings/:id/status`, the table `ALLOWED_FROM` in `BookingService`):

| From | To | Meaning | Effect on the items (same transaction) |
|---|---|---|---|
| `confirmed` | `active` | the customer picks the items up | all items must be `available` (else `409 EQUIPMENT_UNAVAILABLE`), then they become `rented` |
| `confirmed` | `cancelled` | the booking is cancelled | none |
| `active` | `returned` | the customer returns the items | `rented` → `available` |

Everything else → `409 INVALID_STATUS_TRANSITION`, for example returning something that was never picked up, or making a cancelled booking active again. `returned` and `cancelled` are final. An unknown status (`"banana"`) → `400`. A cancelled booking can never come back, because the overlap check only looks at `confirmed` and `active`: a cancelled booking that came back could overlap a booking made in the meantime.

### Condition reports

| Rule | Why |
|---|---|
| **POST:** `404 EQUIPMENT_NOT_FOUND` if the item does not exist or is retired. Nothing is saved in MongoDB. | You should not be able to write a report about something that is not in stock. The assignment allows this rule ("if your API chooses it"). |
| **GET:** no check in MySQL. Always `200`, an empty list if there are no reports. | The damage history of a retired item should still be readable, the same idea as soft delete. |
| **`checklist`** is a list of 1–20 texts, each at most 100 characters. `notes` at most 1000 characters. | Own limits that stop huge documents, the same idea as max 10 items per booking. |
| **Old v1 reports are not rebuilt.** v1 saved `checklist` as an object (`{ "hull": true, "skirt": false }`). `toApiReport` shows them as `["hull: ok", "skirt: not ok"]`. | The assignment: do not rebuild a working database to fit an example, write an adapter in the code. GET always returns the same shape. |

### IDs

`parseId` accepts only whole numbers from 1 to 2147483647 (`abc`, `0`, `-1`, `1.5`, `007` → `400 INVALID_ID`). 2147483647 is the largest value of a signed `INT`, which is the type of the id columns in `setup.sql`. That is why `missingId` in Postman is `999999`, not the assignment's `4294967295` (that gives `400`, not `404`, in my API).

---

## Example requests (curl)

The examples assume a fresh database (`setup.sql` + `seed.sql`). `-i` shows the status code and the headers. Tested on Linux with bash; in Windows PowerShell, use `curl.exe` and different quoting, or use Postman.

```bash
BASE=http://localhost:3000

# 1. Health
curl -i $BASE/api/health

# 2. List, with filter and sorting
curl -i "$BASE/api/equipment?status=available&sort=-dailyRate"

# 3. One item
curl -i $BASE/api/equipment/1

# 4. Create → 201, Location: /api/equipment/23
curl -i -X POST $BASE/api/equipment \
  -H "Content-Type: application/json" \
  -d '{"name":"Hilleberg Anjan 2","category":"2-person tent","depot":"NordicRent Centrum, Umeå","dailyRate":220,"status":"available"}'

# 5. Replace all five fields → 200
curl -i -X PUT $BASE/api/equipment/23 \
  -H "Content-Type: application/json" \
  -d '{"name":"Hilleberg Anjan 2 GT","category":"2-person tent","depot":"NordicRent Fjäll, Östersund","dailyRate":240,"status":"available"}'

# 6. Change only the price → 200
curl -i -X PATCH $BASE/api/equipment/23 \
  -H "Content-Type: application/json" \
  -d '{"dailyRate":259}'

# 7. Retire → 204 (then GET /api/equipment/23 gives 404)
curl -i -X DELETE $BASE/api/equipment/23

# 8–9. Categories and depots
curl -i $BASE/api/categories
curl -i $BASE/api/depots

# 10–11. Bookings
curl -i $BASE/api/bookings
curl -i $BASE/api/bookings/1

# 12. Book items 1 and 2 → 201, Location: /api/bookings/17
curl -i -X POST $BASE/api/bookings \
  -H "Content-Type: application/json" \
  -d '{"customerId":1,"startDate":"2027-03-01","endDate":"2027-03-04","items":[{"equipmentId":1,"quantity":1},{"equipmentId":2,"quantity":1}]}'

# 13. Cancel it → 200
curl -i -X PATCH $BASE/api/bookings/17/status \
  -H "Content-Type: application/json" \
  -d '{"status":"cancelled"}'

# 14. Save a condition report → 201
curl -i -X POST $BASE/api/reports \
  -H "Content-Type: application/json" \
  -d '{"equipmentId":1,"notes":"Small scratch on the hull","checklist":["hull","paddle","spray skirt"],"damageFlag":false}'

# 15. Reports for item 1, newest first → 200
curl -i $BASE/api/reports/equipment/1
```

**Errors that can be reproduced:**

```bash
# 400 INVALID_ID
curl -i $BASE/api/equipment/abc

# 404 EQUIPMENT_NOT_FOUND
curl -i $BASE/api/equipment/999999

# 409 EQUIPMENT_RENTED: item 4 is rented
curl -i -X PATCH $BASE/api/equipment/4 \
  -H "Content-Type: application/json" \
  -d '{"status":"available"}'

# 409 BOOKING_CONFLICT: run the booking in step 12 twice (without cancelling it in between)

# 409 INVALID_STATUS_TRANSITION: a cancelled booking cannot become active
curl -i -X PATCH $BASE/api/bookings/17/status \
  -H "Content-Type: application/json" \
  -d '{"status":"active"}'

# 415 UNSUPPORTED_MEDIA_TYPE: no JSON Content-Type
curl -i -X POST $BASE/api/equipment -d 'name=Tent'
```

---

## Architecture

### Folder structure

```
nordicrent-api/
├── .env.example              # the settings, without real secrets
├── package.json              # dependencies + "npm start" and "npm test"
├── README.md                 # this file
├── STARTING_POINT.md         # what existed from the MySQL course, what v2 added
├── STARTING_POINT_V3.md      # what existed in v2, what v3 added
├── TEST_PLAN.md              # why these tests, what is mocked, what is not tested
├── TDD_LOG.md                # two RED → GREEN → REFACTOR cycles
├── MANUAL_CHECKS.md          # what Postman/Swagger actually returned
├── DATABASE_TESTS.md         # database tests v1
├── DATABASE_TESTS_V2.md      # database tests v2 (privileges, transactions, locking)
├── __tests__/                # automated tests (Jest and Supertest)
├── database/
│   ├── setup.sql             # tables, constraints, application user + GRANTs
│   ├── seed.sql              # sample data
│   └── queries.sql           # SQL queries + COMMIT/ROLLBACK examples (v1)
├── docs/
│   ├── openapi.yaml          # OpenAPI 3.0 description of all 15 routes
│   └── er-diagram.md         # ER diagram
├── postman/                  # my exported collection + environment
├── public/                   # the ready-made frontend (index.html, app.js, styles.css)
└── src/
    ├── server.js             # entry point: .env, database check, app.listen
    ├── app.js                # createApp(): JSON parser, objects (DI), routers, static, Swagger, errors
    ├── config/
    │   ├── db.js             # the MySQL pool
    │   └── mongo.js          # the MongoDB client + reportsCollection()
    ├── routes/               # HTTP: req → service → res
    │   ├── equipment.routes.js
    │   ├── lookup.routes.js  # categories + depots
    │   ├── booking.routes.js
    │   └── report.routes.js
    ├── services/             # business rules
    │   ├── equipmentService.js
    │   ├── bookingService.js
    │   └── reportService.js
    ├── rules/                # pure booking rules, no SQL
    │   └── bookingRules.js
    ├── repositories/         # SQL and MongoDB calls only
    │   ├── equipmentRepository.js
    │   ├── lookupRepository.js
    │   ├── bookingRepository.js
    │   └── reportRepository.js
    ├── validators/           # checks the format of body and query
    │   ├── equipmentValidator.js
    │   ├── bookingValidator.js
    │   └── reportValidator.js
    ├── middleware/
    │   ├── asyncRoute.js     # sends errors from async handlers to errorHandler
    │   └── errorHandler.js   # notFound + errorHandler: one JSON error format
    └── utils/
        ├── ApiError.js       # error class with status + code
        ├── parseId.js
        ├── requireJsonBody.js
        ├── toApiEquipment.js # MySQL row → API object
        ├── toApiBooking.js
        └── toApiReport.js    # MongoDB document → API object (+ v1 adapter)
```

### Route → service → repository

Every layer has one job and only talks to the layer below it:

| Layer | Job | Knows about HTTP (`req`, `res`, status)? | Knows about SQL / MongoDB? |
|---|---|---|---|
| **Route** (`routes/`) | reads `req.params`, `req.query`, `req.body`, calls the validator and the service, chooses the status code and headers (`201`, `Location`) | yes | no |
| **Validator** (`validators/`) | checks the **format** of the input (types, lengths, unknown fields) and returns a clean object | no (throws `ApiError`) | no |
| **Service** (`services/`) | the **business rules**: status rules, names → ids, allowed status changes, "the item must exist before a report is saved", `404` when nothing is found, translation to the API format | no (throws `ApiError`) | no, asks the repository |
| **Repository** (`repositories/`) | **only** SQL (`mysql2/promise` with `?`) and MongoDB calls, transactions, returns the rows | no | yes |

The flow of `PATCH /api/equipment/4` with `{"status":"available"}`:

```
Postman / frontend
  → Express: express.json() parses the body
  → equipment.routes.js   parseId("4") → 4, requireJsonBody, validateEquipmentBody(body, { partial: true })
  → EquipmentService      update(4, { status: "available" })
       → EquipmentRepository.findById(4)   SELECT … JOIN … → { status: 'rented', … }
       rule: rented + available → throw new ApiError(409, 'EQUIPMENT_RENTED', …)
  → asyncRoute catches the error → next(error)
  → errorHandler          res.status(409).json({ error: { code, message } })
```

If everything is fine, the service saves with `repository.update(…)`, reads the item again with `get(id)` and returns it through `toApiEquipment`, and the route answers `200` with the object.

### Dependency injection

The classes do not create or import what they depend on: they get it through the `constructor` and keep it in `this`. Everything is put together in one place, `createApp({ pool, reportsCollection })` in `src/app.js`. Since v3, `createApp` also receives the database connections from outside: `server.js` passes in the real ones and the tests pass in fake ones.

```js
const equipmentRepository = new EquipmentRepository(pool);
const equipmentService = new EquipmentService(equipmentRepository);
app.use('/api/equipment', createEquipmentRouter(equipmentService));
```

```js
class EquipmentService {
  constructor(repository) {
    this.repository = repository;   // saved on the object, used by every method
  }

  async get(id) {
    const row = await this.repository.findById(id);
    if (!row) {
      throw new ApiError(404, 'EQUIPMENT_NOT_FOUND', 'Equipment not found');
    }
    return toApiEquipment(row);
  }
}
```

**Why:**
- The whole app shares **one** MySQL pool, created in `config/db.js` and passed down.
- `EquipmentService` does not know where the data comes from, only that `this.repository` has `findById`, `update` and so on. The service could be given another repository (for example a fake one in a test) without changing the service.
- The same object can be shared: `ReportService` gets the **same** `equipmentRepository` instance as the equipment router.
- All the connections between the parts can be read in one file (`app.js`).

### The classes

| Class | File | Gets in `constructor` | Responsibility |
|---|---|---|---|
| `EquipmentRepository` | `repositories/equipmentRepository.js` | `pool` | SQL for equipment: `findAll(filters)` (JOIN, filters, sorting whitelist), `findById`, `create`, `update`, `retire`, `findCategoryIdByName`, `findDepotIdByNameCity` |
| `EquipmentService` | `services/equipmentService.js` | `repository` | status mapping and rented rules (`409`), names → ids (`400`), `404`, `toApiEquipment` |
| `LookupRepository` | `repositories/lookupRepository.js` | `pool` | `findCategories`, `findDepots` (mapping with `AS id` directly in SQL) |
| `BookingRepository` | `repositories/bookingRepository.js` | `pool` | `findAll`, `findById`, and the two transactions `create` and `changeStatus` |
| `BookingService` | `services/bookingService.js` | `repository` | allowed status changes (`ALLOWED_FROM`), `404`, `toApiBooking` |
| `ReportRepository` | `repositories/reportRepository.js` | `getCollection` (a function) | MongoDB: `insertOne` with `createdAt`, `find` + `sort` |
| `ReportService` | `services/reportService.js` | `reportRepository`, `equipmentRepository` | checks the item in MySQL before saving in MongoDB (`404`), `toApiReport` |
| `ApiError` | `utils/ApiError.js` | `status`, `code`, `message` | an `Error` that also carries the HTTP status and the error code |

The routers are not classes but functions (`createEquipmentRouter(service)`) that get the service and return an `express.Router()`. That is the same dependency injection, without a class.

### Categories and depots: no service layer

`GET /api/categories` and `GET /api/depots` go from the router straight to `LookupRepository`, without a service in between:

```js
const lookupRepository = new LookupRepository(pool);
app.use('/api/categories', createCategoryRouter(lookupRepository));
app.use('/api/depots', createDepotRouter(lookupRepository));
```

**Why:** the service layer is where the business rules live. Equipment has rules (status mapping, names → ids, conflicts), so it goes route → `EquipmentService` → `EquipmentRepository`. Categories and depots are read-only lists without any rules, so a `LookupService` would only pass the call on. The assignment says to add layers "only when the responsibilities become clearer", and that more classes do not automatically give a better solution. The repository maps the columns to the API format directly in SQL (`category_id AS id`).

### Reports: a service with two repositories

`ReportService` gets both a MongoDB repository and a MySQL repository:

```js
const reportRepository = new ReportRepository(reportsCollection);
const reportService = new ReportService(reportRepository, equipmentRepository);
```

**Why a service here:** it is the only rule that joins the two databases (the item must exist in MySQL before the report is saved in MongoDB). Without a service, the router would have to talk to both databases itself.

**Why `reportsCollection` without `()`:** `createApp()` runs before `connectMongo()` in `server.js`, so the collection does not exist yet when the repository is created. The repository gets the **function** and calls `this.getCollection()` first when a request comes in, after MongoDB is connected.

### Helper functions

| Function | File | What it does |
|---|---|---|
| `parseId(raw)` | `utils/parseId.js` | text from the URL → a whole number 1–2147483647, else `400 INVALID_ID`. Stops bad ids before the database. |
| `requireJsonBody(req)` | `utils/requireJsonBody.js` | `req.is('application/json')`, else `415`. Used on every POST/PUT/PATCH. |
| `validateEquipmentBody(body, { partial })` | `validators/equipmentValidator.js` | `partial: false` = POST/PUT (all five fields), `partial: true` = PATCH (at least one). Unknown fields, types, lengths, `dailyRate`. |
| `validateEquipmentQuery(query)` | same file | `status` and `sort` against whitelists, `category`/`depot` as text |
| `validateBookingBody(body)` | `validators/bookingValidator.js` | ids, real dates, `endDate > startDate`, 1–10 items, `quantity` 1, no duplicates. Returns `{ customerId, startDate, endDate, equipmentIds }`. |
| `validateBookingStatusBody(body)` | same file | only `{ "status": … }` with a known status |
| `validateReportBody(body)` | `validators/reportValidator.js` | the four report fields, trims the texts |
| `toApiEquipment(row)` | `utils/toApiEquipment.js` | MySQL row → API object (names, `Number()`, status mapping) |
| `toApiBooking({ booking, lines })` | `utils/toApiBooking.js` | booking row + line rows → one object with `items` |
| `toApiReport(document)` | `utils/toApiReport.js` | `_id` → `id`, v1 checklist object → list |
| `asyncRoute(handler)` | `middleware/asyncRoute.js` | wraps an `async` handler: if it throws, the error goes to `next(error)`. Express 4 does not do that by itself. |
| `ApiError` + `errorHandler` | `utils/ApiError.js`, `middleware/errorHandler.js` | one JSON error format, see [Error handling](#error-handling) |
| Conflict checks | `EquipmentService.update`/`retire`, `BookingRepository.create`/`changeStatus` | `EQUIPMENT_RENTED`, `BOOKING_CONFLICT`, `EQUIPMENT_UNAVAILABLE`, `INVALID_STATUS_TRANSITION` |
| Transactions | `BookingRepository.create` and `changeStatus` | `beginTransaction` / `commit` / `rollback` / `release`, see [Transaction design](#transaction-design) |

---

## Error handling

Errors are found where they happen, but all of them are sent to the client in **one place** and in **one format**.

**1. An error is thrown where it is found**, as an `ApiError` with status, code and message:

```js
throw new ApiError(404, 'EQUIPMENT_NOT_FOUND', 'Equipment not found');
```

- `parseId` and `requireJsonBody` → `400` / `415`
- the validators → `400 VALIDATION_ERROR` with a message that says which field is wrong
- the services → `404` and the business rules (`400`, `409`)
- `BookingRepository` → inside the transactions, so the check and the change happen together (see [Transaction design](#transaction-design))

**2. `asyncRoute` passes it on.** Every handler is wrapped in `asyncRoute(...)`. If it throws (or a database call fails), the error is sent to `next(error)` instead of being lost. So the routes need no `try/catch`.

**3. `errorHandler` answers.** It is registered **last** in `app.js` and turns every error into `{ "error": { "code", "message" } }`:

| Error | Status | Code |
|---|---|---|
| `ApiError` | its own status | its own code |
| malformed JSON (from `express.json()`) | `400` | `INVALID_JSON` |
| malformed URL, for example `/api/equipment/%` | `400` | `INVALID_URL` |
| unsupported charset in `Content-Type` | `415` | `UNSUPPORTED_MEDIA_TYPE` |
| body larger than 16 kB (`express.json({ limit: '16kb' })`) | `413` | `BODY_TOO_LARGE` |
| MySQL `ER_DUP_ENTRY` (1062), `ER_ROW_IS_REFERENCED_2` (1451) | `409` | `DB_CONFLICT` |
| MySQL `ER_CHECK_CONSTRAINT_VIOLATED` (3819), `ER_NO_REFERENCED_ROW_2` (1452) | `400` | `DB_INVALID_INPUT` |
| anything else | `500` | `INTERNAL_ERROR` |

The MySQL branches are the **second line of defence**: the validators and services should stop bad data first, but if something gets past them, the database constraints (`UNIQUE`, `CHECK`, foreign keys) still stop it, and the client gets a clear `400`/`409` instead of a `500`.

On `500` the client only gets `Internal server error`. The real error (SQL text, table names, stack trace) is only logged in the terminal, so the client cannot see how the database is built.

**The order in `app.js` matters**, because Express tries the middleware from top to bottom:

```
express.json({ limit: '16kb' })   1. parse the body (can throw 400/413)
/api/health, the four routers      2. the API
express.static('public')           3. the frontend files
/api-docs                          4. Swagger UI
notFound                           5. nothing matched → 404 NOT_FOUND
errorHandler                       6. last: has four parameters (err, req, res, next)
```

---

## Transaction design

Two operations change several rows that must stay consistent, so both run as **one transaction: all or nothing**. Both are in `BookingRepository`.

### `POST /api/bookings` (`create`)

1. The router has already validated the body (`validateBookingBody`).
2. One connection is taken from the pool (`pool.getConnection()`). A transaction only exists on the connection that started it, so every query uses `connection.execute()`, not `pool.execute()`.
3. `beginTransaction()`.
4. **The customer** must exist and not be anonymized (`deleted_at IS NULL`), else `400 INVALID_CUSTOMER`.
5. **Lock the items:** `SELECT … FROM equipment WHERE equipment_id IN (?, ?) AND status <> 'retired' FOR UPDATE`. Missing or retired → `400 INVALID_EQUIPMENT`. In `maintenance` → `409 EQUIPMENT_UNAVAILABLE`.
6. **Overlap check:** is any of the items on a `confirmed` or `active` booking whose dates overlap (`start_date <= new end AND end_date >= new start`)? Then `409 BOOKING_CONFLICT`. `<=`/`>=` also block the return day, which gives the buffer day. The query ends with `FOR SHARE`, see below.
7. `INSERT` into `bookings` (status gets its default value `confirmed`).
8. One `INSERT … SELECT` per item into `booking_lines`: the daily price is **copied from `equipment`** (a price snapshot). The client can never set the price.
9. `commit()` and return the new id. The service reads the booking again with `get(id)`, and the route answers `201` + `Location: /api/bookings/<id>`.

If anything fails, our own `ApiError` or a MySQL error, the `catch` block runs `rollback()` (through `undo(connection)`) and throws the error on to `errorHandler`. If `rollback()` fails too, that is only logged, so the original error is not lost. Nothing is saved, not even the lines for the items that were fine. In `finally` the connection is always given back to the pool with `release()`.

**Why `FOR UPDATE`:** without the lock, two requests for the same item at the same moment could both pass the overlap check (neither can see the other's uncommitted booking), and the item would be double-booked. With `FOR UPDATE` the second request has to wait at step 5 until the first one has committed, and then its overlap check sees the new booking and answers `409`. This was a known limitation in v1 and is fixed in v2 (test DB2-04).

**Why `FOR SHARE` on the overlap check:** the lock alone was not enough, test DB2-04 found a double booking on the first run. MySQL uses `REPEATABLE READ`: a transaction reads from a *snapshot* taken at its first plain `SELECT`, here the customer check in step 4, before the other booking was committed. So after waiting for the lock, a plain overlap `SELECT` still read the old snapshot and missed the new booking. A locking read (`FOR SHARE`) always reads the latest committed rows. `FOR SHARE` and not `FOR UPDATE`, because `FOR UPDATE` needs `UPDATE` on `booking_lines`, which the application user does not have.

**Where the rules are:** the rules themselves are pure functions in `src/rules/bookingRules.js`. `BookingRepository` calls them inside the transaction.

**Why the checks run in the repository and not in the service:** the check and the insert must be in the same transaction, on the same connection, while the rows are locked. If the service checked first and the repository saved afterwards, another booking could slip in between.

### `PATCH /api/bookings/:id/status` (`changeStatus`)

1. `SELECT status FROM bookings WHERE booking_id = ? FOR UPDATE`: lock the booking, so two status changes cannot run at the same time. Missing → `404`.
2. Is the current status in the allowed list from `BookingService` (`ALLOWED_FROM`)? Else `409 INVALID_STATUS_TRANSITION`.
3. `active`: lock the booking's items (`FOR UPDATE OF e`), all must be `available`, then they become `rented`.
4. `returned`: the items that are `rented` become `available`.
5. `UPDATE bookings SET status = ?`, then `commit()`.

The booking and its items change together or not at all. `FOR UPDATE OF e` locks only the `equipment` rows of the JOIN: the application user has no `UPDATE` privilege on `booking_lines`, and MySQL needs that privilege to lock rows there (a plain `FOR UPDATE` gave `ERROR 1142`).

The tests are in `DATABASE_TESTS.md` (DB-03, DB-07) and `DATABASE_TESTS_V2.md` (DB2-03, DB2-04).

---

## Frontend

The frontend in `public/` (`index.html`, `app.js`, `styles.css`) is the **ready-made frontend that came with the assignment**. The design and most of the code are not mine. My work is the backend it talks to.

- `src/app.js` serves it with `app.use(express.static(path.join(__dirname, '..', 'public')))`, after the API routers and before `notFound`. `'..'` because `app.js` is in `src/`, so `public/` is one folder up.
- It uses `GET /api/equipment` (list), `POST` (add), `PUT` (edit, always all five fields) and `DELETE` (remove → retire). The error messages are read with `data?.error?.message`, which is my error format.
- **My change:** category and depot are dropdowns (`<select>`) instead of free text. `loadOptions()` in `public/app.js` fetches `/api/categories` and `/api/depots` and fills them, so the user can only choose names that exist. The change is marked `// NordicRent change:` in `public/app.js`. The backend still validates the names (a wrong name from Postman → `400 INVALID_CATEGORY`). The change was written with the help of an AI tool after my instructions. I tested it in the browser (DevTools → Network) and can explain how it works.
- Search and the status filter in the page are done in the browser on the list that is already fetched, not with `?status=`.

Open `http://localhost:3000/`. Every call can be followed in the browser's DevTools → **Network** (method, status, request and response body).

## API documentation (OpenAPI and Swagger UI)

- **`docs/openapi.yaml`** (OpenAPI 3.0.3) describes all 15 routes: parameters, request bodies, success responses, error responses, and the schemas `Equipment`, `EquipmentInput`, `EquipmentPatch`, `Category`, `Depot`, `Booking`, `BookingInput`, `BookingStatusInput`, `Report`, `ReportInput` and `Error`. My own rules (above) are written in the descriptions.
- **Swagger UI** on `http://localhost:3000/api-docs` shows the file as a web page. *Try it out* sends real requests to the running API.
- `src/app.js` loads the file once at start with `yamljs` and serves it with `swagger-ui-express`. After a change in the yaml file the server must be restarted.
- The file does not change how the API behaves, it only describes it, so it has to be kept in sync with the code by hand.

`docs/openapi.yaml` was partly written with the help of an AI tool. I wrote the start of the file myself (`info`, `servers`, `tags`, the health route and the connection to Swagger UI in `app.js`) and the shared `components` (the schemas, the error responses and the `IdPath` parameter). The descriptions of the remaining routes under `paths` were added with AI help, following the same pattern. I then went through them against the code (status codes, error codes, required fields and my own rules), checked that the file loads and that every `$ref` points to something that exists, and tried several of the routes with *Try it out* in Swagger UI.

## Postman

The folder `postman/` has my exported files:

- `NordicRent_API_v2_Manual.postman_collection.json`: all 15 routes and the error scenarios, in folders `01`–`06`, with my own extra requests
- `NordicRent_Local.postman_environment.json`: the variables

**Use them:**

1. Start the API and reset the database (`setup.sql` + `seed.sql`).
2. In Postman: **Import** → choose both files.
3. Choose the environment **NordicRent Local** in the top right corner.
4. Run the requests one by one, folder by folder.

**The variables:**

| Variable | Value | Note |
|---|---|---|
| `baseUrl` | `http://localhost:3000` | change if you use another `PORT` |
| `equipmentId` | `1` | an available item in the sample data |
| `newEquipmentId` | set by hand | copy the `id` from the `POST` equipment response, then run PUT/PATCH/DELETE |
| `bookingId` | `1` | an existing booking |
| `newBookingId` | set by hand | copy the `id` from the `POST` booking response |
| `customerId` | `1` | an active customer |
| `missingId` | `999999` | does not exist → `404`. Not `4294967295`, which is above the `INT` limit and gives `400` here, see [IDs](#ids). |

The ids in the bodies are written without quotes (`"customerId": {{customerId}}`), so they are sent as numbers. The files contain no passwords and no test scripts: they are for manual checks, and the results are in `MANUAL_CHECKS.md`. The automated tests are in `__tests__/`.

## Automated tests

```bash
npm ci
npm test                 # all tests
npm run test:coverage    # with coverage
```

No database and no `.env` are needed: the tests use fake connections and never touch real data.

| Type | What runs for real | What is mocked |
|---|---|---|
| Unit | one function or class | its repository or database connection |
| HTTP (`app.test.js`, `*.api.test.js`) | route, service, repository and error handling | the MySQL pool and the MongoDB collection |

There are no automated integration tests against real databases. What the tests do not prove is described in [`TEST_PLAN.md`](TEST_PLAN.md).

**AI help:** I used an AI tool (Claude) as a tutor in v3. I wrote the validator, service and first HTTP tests with its hints and corrections. It drafted the tests for `BookingRepository`, the booking and report routes, `bookingRules.js` and parts of the documentation.

---

## Manual checks and database tests

- [`MANUAL_CHECKS.md`](MANUAL_CHECKS.md): what Postman and Swagger UI actually returned (create, GET, PUT, PATCH, DELETE, a real `409`, invalid id, Swagger UI).
- [`DATABASE_TESTS.md`](DATABASE_TESTS.md): the database tests from the MySQL course (v1).
- [`DATABASE_TESTS_V2.md`](DATABASE_TESTS_V2.md): v2 tests: the application user's privileges, the booking transactions and the locking.

---

## Database design

The ER diagram is in [`docs/er-diagram.md`](docs/er-diagram.md).

### Normalization (3NF)

The data is split so that each table describes one thing and each piece of information is stored in one place only. Tables are connected with foreign keys.

| Table | Why it exists |
|---|---|
| `customers` | All information about a customer in one place. |
| `depots` | The locations where NordicRent operates. Only information about the depots. |
| `categories` | A separate entity with name and description. Many items belong to the same category, so the description is stored once instead of on every item. |
| `equipment` | The physical items and their status. Linked to one depot (each depot has its own equipment) and one category (many items can share a category). |
| `bookings` | What applies to the whole booking: customer, date range, status and when the booking was made. A customer can have many bookings, a booking has exactly one customer. |
| `booking_lines` | Connects bookings and equipment (N:M). Without it, a booking would have to contain its items, or an item its bookings. Now `equipment` is only about equipment and `bookings` only about the booking. |

Dependencies that were removed by splitting the tables:

- **Depot city and address** depend on the depot, not on the item. If they were stored on every item in `equipment`, a moved depot would have to be updated on many rows (a transitive dependency: `equipment_id → depot_id → city`). Now they are stored once, in `depots`.
- **Category description** is stored once in `categories`, not repeated on every item.
- **Customer name, email and phone** are stored once in `customers`, not on every booking.
- **Dates and customer** belong to the whole booking, so they are stored in `bookings`, not repeated on every booking line.

The price on `booking_lines` is not a repeated copy, see below.

### One row per physical item (no quantity column)

Each row in `equipment` is **one physical item** with its own id, not a product with a stock quantity. Two Prijon Kodiak kayaks are two rows (items 1 and 3). A `quantity` column was considered, as in a warehouse system, but it does not fit a rental business, because every item has things of its own:

- **its own status:** one kayak can be in maintenance while the other is rented out
- **its own bookings:** the overlap check is about *this* kayak on *these* dates
- **its own condition reports** in MongoDB: a crack belongs to one specific item
- **its own depot**

With `quantity = 2` on one row it would no longer be possible to tell *which* kayak is damaged or rented. The number of items is still available, but it is **calculated** instead of stored, for example `COUNT(*) … WHERE status = 'available' GROUP BY category, depot`. This is the same principle as the total price of a booking: a stored count could drift away from the real rows. This is also why `quantity` in the booking API is always `1`.

The type of item (single or double kayak, 2- or 4-person tent, gravel bike or mountain bike …) is given by the **category**, which is what customers and staff filter on.

### Price stored on booking lines

`booking_lines` stores the daily price that applied **when the booking was made**. `equipment` stores the **current** price. These are two different facts, not a copy of the same one, even if they have the same value at the moment of booking. This means old bookings do not change when prices change (for example with `PATCH /api/equipment/:id`), and it does not break 3NF.

### Total price is calculated, not stored

`bookings` has no total price column. The total is calculated when it is read: the sum of the daily prices in `booking_lines` × the number of days. A stored total would be derived from other columns and could get out of sync with the rows (for example if single items could be cancelled in the future). Without a total column it can never be wrong, and the schema stays in 3NF. The same calculation (price × days) is also used in the top earners query in `database/queries.sql`.

### Foreign keys and ON DELETE

| Foreign key | References | ON DELETE | Reason |
|---|---|---|---|
| `equipment.depot_id` | `depots` | RESTRICT | A depot with equipment cannot be deleted. If a depot closes, its equipment is moved first. |
| `equipment.category_id` | `categories` | RESTRICT | A category cannot be deleted while items use it. |
| `bookings.customer_id` | `customers` | RESTRICT | A booking cannot exist without a customer, and the booking history must be protected. Customers are anonymized instead of deleted. |
| `booking_lines.booking_id` | `bookings` | CASCADE | A booking line means nothing without its booking. |
| `booking_lines.equipment_id` | `equipment` | RESTRICT | Protects the booking history (totals are calculated from the rows). Items are retired instead of deleted, so `DELETE /api/equipment/:id` sets status `retired`. |

### Customer deletion policy

Customers are never deleted from the database, they are anonymized. This is why `bookings.customer_id` uses `ON DELETE RESTRICT`: the database itself protects the booking history.

1. A customer with active bookings (`confirmed` or `active`) cannot be removed.
2. Otherwise the customer's personal data (name, email, phone) is removed and `deleted_at` is set. The row and the booking history are kept.

Reason: deleting the row with `ON DELETE CASCADE` would also delete old bookings and change revenue statistics (e.g. top earners), and in a real company bookkeeping rules require financial records to be kept for several years. Anonymization removes the personal data (GDPR) but keeps the history correct.

This policy was approved by the teacher in the MySQL course. Customer routes are not part of the v2 contract. The API only reads `customer_id` and `deleted_at` (a column privilege), so an anonymized customer cannot make a new booking, and the API never touches personal data.

### Backend and frontend

See [Connection between backend and frontend](docs/er-diagram.md#connection-between-backend-and-frontend) in the ER diagram document (`GET /api/equipment` joins the ids into names that a frontend can show).

---

## SQL queries

`database/queries.sql` contains the queries that show the SQL part of the project (from the MySQL course). They are run directly in MySQL and do not have their own API routes.

| # | Shows | Question it answers |
|---|---|---|
| 1 | JOIN with three tables | What equipment do we have, in which city and category, with status and current price? (the basis for `GET /api/equipment`) |
| 2 | GROUP BY + COUNT | How many items still in use (not retired) does each depot have? |
| 3 | Nested SELECT | Which customers have made more bookings than the average customer? |
| 4 | Nested SELECT | Which items have earned more than the average item? (price on the booking line × number of days, only returned bookings) |

At the end of the file there are two transactions that show **ROLLBACK** (a booking line that fails undoes the whole booking) and **COMMIT**, with the expected row counts as comments. Run them right after `setup.sql` + `seed.sql`.

## MySQL vs MongoDB

**What a condition report is.** A condition report is filled in after the customer has returned the items from a booking. The report contains the item's id (`equipmentId`), notes about any damage or other deviation (`notes`), a checklist that was gone through (`checklist`) and `damageFlag` to mark whether the item is damaged.

**Why documents.** The reports look different depending on the item's category. For example, a tent has a checklist with canvas and tent pegs, and an e-bike has frame, tyres and battery health. In MongoDB each report can have the checklist that fits the item, without empty columns. If we add a new category, for example stand-up paddle boards (SUP), storing its checklist in MySQL would need a new table or new columns. In MongoDB the new reports are simply saved with their own checklist. The format has also already changed once without any migration: v1 saved the checklist as an object, v2 as a list, and both kinds live in the same collection (see `toApiReport`).

**Why bookings stay in MySQL.** Bookings stay in MySQL because the database needs the booking dates to know what is rented out and when. A booking is also connected to `booking_lines` and `equipment` with foreign keys, which MongoDB cannot do towards MySQL. The booking and its lines are saved in a transaction with locked rows: all or nothing.

**The trade-off.** MongoDB does not check by itself that a document has the right fields, so `validateReportBody` in the backend does it. Without it, any data could be saved as a report. In MySQL the database is responsible for the structure, in MongoDB the backend is. Since `equipmentId` is not a foreign key (there is no foreign key between two databases), `ReportService` first asks MySQL whether the item exists. If it does not, the API answers `404` and nothing is saved in MongoDB.

## Security

- **Application user instead of root:** the API connects as `nordicrent_app_user`, which only has the privileges the routes need (see [Database settings](#database-settings)). It has no `DELETE`, `DROP` or `GRANT`, so even a bug in the code cannot delete data or change the schema. On `customers` it can only read two columns, never personal data.
- **Parameterized queries:** every value in SQL is sent with `?` placeholders, separately from the SQL text, so user input is always treated as data and never as SQL code. This protects against SQL injection.
- **Whitelist for sorting:** `?` only works for values, not for column names or `DESC`. So `?sort=` is checked against a list (`name`, `dailyRate`, `-dailyRate`), and the `ORDER BY` text is chosen from a fixed object in the repository. User text is never put into the SQL.
- **Validation of all input** before it reaches MySQL or MongoDB, including unknown fields. For MongoDB, which has no schema, the validator and the check in MySQL are the only protection.
- **Limits:** JSON bodies larger than 16 kB → `413`. Max 10 items per booking, max 20 checklist items, text lengths that match the columns.
- **`.env`:** the passwords and settings are read from `.env`, which is not committed and not in the ZIP. `.env.example` only has the local development values.
- **Generic error messages:** the client never sees SQL text, table names or stack traces (see [Error handling](#error-handling)).
