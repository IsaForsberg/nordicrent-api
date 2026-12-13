# Manual API checks

Every request below was sent **manually** in Postman (collection `NordicRent API v2`, environment `NordicRent Local`) against my own server on `http://localhost:3000`, on **2026-12-13**. No test scripts. "Actual" is what Postman showed.

**Starting point:** fresh database (`setup.sql` + `seed.sql`). MongoDB was not reset, so item 1 already had two older reports (one from v1, one from an earlier Postman run).

**Environment values used:** `equipmentId` = 1, `bookingId` = 1, `customerId` = 1, `missingId` = 999999 (see the README, *IDs*), `newEquipmentId` = 23 and `newBookingId` = 17 (set by hand after the POST requests).

All errors had the shape `{ "error": { "code": "...", "message": "..." } }`.

---

## 01 Health & lookups

| Request | Expected | Actual | Comment |
|---|---|---|---|
| `GET /api/health` | 200 | **200** | `{ "status": "ok" }` |
| `GET /api/categories` | 200 array | **200** | 9 categories |
| `GET /api/depots` | 200 array | **200** | 3 depots |

## 02 Equipment: create, read, update, delete

| Request | Expected | Actual | Comment |
|---|---|---|---|
| `GET /api/equipment` | 200 array | **200** | array with `id`, `name`, `category`, `depot`, `dailyRate`, `status` |
| `GET /api/equipment?status=available&sort=dailyRate` | 200 array | **200** | only available items, cheapest first |
| `GET /api/equipment/1` | 200 object | **200** | one object |
| `POST /api/equipment` | 201 + `Location` | **201**, `Location: /api/equipment/23` | created `{ "id": 23, "name": "Postman Demo Lantern", "category": "2-person tent", "depot": "NordicRent Centrum, Umeå", "dailyRate": 179, "status": "available" }` |
| `GET /api/equipment/23` | 200 | **200** | same object, right id |
| `PUT /api/equipment/23` (all five fields) | 200 | **200** | name → "Postman Demo Lantern Updated", `dailyRate` 199 |
| `PATCH /api/equipment/23` `{ "dailyRate": 229 }` | 200 | **200** | only `dailyRate` changed |
| `DELETE /api/equipment/23` | 204, empty body | **204** | the item is retired (soft delete) |

## 03 Bookings

| Request | Expected | Actual | Comment |
|---|---|---|---|
| `GET /api/bookings` | 200 array | **200** | |
| `GET /api/bookings/1` | 200 object | **200** | with `items` |
| `POST /api/bookings` (customer 1, item 1, 2026-12-20 → 2026-12-21) | 201 + `Location` | **201**, `Location: /api/bookings/17` | `{ "id": 17, "status": "confirmed", "items": [{ "equipmentId": 1, "quantity": 1 }], … }` |
| `PATCH /api/bookings/17/status` `{ "status": "cancelled" }` | 200 | **200** | `confirmed` → `cancelled` is allowed |

## 04 MongoDB reports

| Request | Expected | Actual | Comment |
|---|---|---|---|
| `POST /api/reports` (item 1) | 201 + object | **201** | `id` = `"6b1eb0c21917aa2f176d3bb3"` (MongoDB `_id` → `id`), `createdAt` set by the server |
| `GET /api/reports/equipment/1` | 200 array | **200** | 3 reports, newest first. The oldest is a v1 report: its checklist object is shown as `["hull: ok", "paddle: ok", "skirt: not ok"]` by `toApiReport` |

## 05 Errors and boundaries

| Request | Expected | Actual | Comment |
|---|---|---|---|
| `GET /api/equipment/abc` | 400 | **400** | `INVALID_ID` |
| `GET /api/equipment/999999` (`missingId`) | 404 | **404** | `EQUIPMENT_NOT_FOUND` |
| `GET /api/equipment/12` (retired) | 404 | **404** | `EQUIPMENT_NOT_FOUND`, retired items are never shown |
| `PATCH /api/equipment/4` `{ "status": "available" }` (item is rented) | 409 | **409** | `EQUIPMENT_RENTED`, only a returned booking can end `rented` |
| `PATCH /api/equipment/4` `{ "dailyRate": 460 }` (item is rented) | 200 | **200** | the price can change, the status stays `rented` |
| `POST /api/equipment` without `status` | 400 | **400** | `VALIDATION_ERROR`, "Missing field(s): status" |
| `POST /api/equipment` with `dailyRate: -5` | 400 | **400** | `VALIDATION_ERROR` |
| `POST /api/equipment` with `secretField` | 400 | **400** | `VALIDATION_ERROR`, "Unknown field(s): secretField" |
| `POST /api/equipment` with `Content-Type: text/plain` | 415 | **415** | `UNSUPPORTED_MEDIA_TYPE`, "Use Content-Type: application/json" |
| `PUT /api/equipment/1` with only `name` | 400 | **400** | `VALIDATION_ERROR`, PUT needs all five fields |
| `PATCH /api/equipment/1` with `{}` | 400 | **400** | `VALIDATION_ERROR`, "Send at least one field to update" |
| `DELETE /api/equipment/999999` | 404 | **404** | `EQUIPMENT_NOT_FOUND` |
| `GET /api/equipment?sort=DROP_TABLE` | 400 | **400** | `VALIDATION_ERROR`, only whitelisted sort keys |
| `GET /api/bookings/not-a-number` | 400 | **400** | `INVALID_ID` |
| `POST /api/bookings` with `items: []` | 400 | **400** | `VALIDATION_ERROR`, 1–10 items |
| `POST /api/bookings` with `endDate` before `startDate` | 400 | **400** | `VALIDATION_ERROR` |
| `POST /api/reports` with `damageFlag: "yes"` | 400 | **400** | `VALIDATION_ERROR`, "damageFlag must be true or false" |
| `GET /api/this-route-does-not-exist` | 404 | **404** | `NOT_FOUND`, from the 404 fallback |
| `DELETE /api/equipment/4` (item is rented) | 409 | **409** | `EQUIPMENT_RENTED`, my own request |
| `GET /api/equipment/4294967295` | 400 | **400** | my own request: larger than a signed `INT`, so `INVALID_ID` (not 404) |

## 06 Conflicts (a real 409)

| Request | Expected | Actual | Comment |
|---|---|---|---|
| `POST /api/equipment` with the same body as an existing item | 201 in my API | **201** | `id` 27. **No 409 by design:** each row is one physical item, so two items with the same name are allowed (like items 1 and 3, both Prijon Kodiak). See the README, *One row per physical item*. |
| `POST /api/bookings` (item 1, 2026-12-20 → 2026-12-21), 1st time | 201 | **201** | booking 18. Booking 17 on the same dates was `cancelled` in folder 03, and only `confirmed`/`active` bookings block. |
| Same request again, while booking 18 is `confirmed` | 409 | **409** | **Real conflict:** `BOOKING_CONFLICT`, "Equipment already booked on these dates: 1". The transaction was rolled back, so no new booking was saved. |

## Swagger UI

| Request | Expected | Actual | Comment |
|---|---|---|---|
| `http://localhost:3000/api-docs` | page loads | **loads** | all 15 operations listed |
| *Try it out* → `GET /api/health` | 200 | **200** | `{ "status": "ok" }`, same answer as in Postman |
