# NordicRent — Database Tests (API v2)

Database tests for NordicRent API v2. The tests from the MySQL course (v1, DB-01 to DB-07) are in [`DATABASE_TESTS.md`](DATABASE_TESTS.md) and are kept as they were handed in. The HTTP checks of the routes (status codes, response bodies) are in `MANUAL_CHECKS.md`; this file only covers what the database itself does.

Each test describes what is tested, how it is run, the expected result and the actual result. Before every test: run `database/setup.sql` followed by `database/seed.sql` (see [Setting up and resetting the database](README.md#setting-up-and-resetting-the-database)). The API runs on `http://localhost:3000`.

| Test ID | What is tested | Date run | Pass/Fail |
|---|---|---|---|
| DB2-01 | Re-run of DB-01 (JOIN) with the extended v2 seed | 2026-12-04 | Pass |
| DB2-02 | Privileges of the application user (new GRANTs in v2) | 2026-12-04 | Pass |
| DB2-03 | Booking status change and equipment status in the same transaction | 2026-12-04 | Pass |
| DB2-04 | Concurrent bookings of the same item (`SELECT … FOR UPDATE`) | | Not run |

---

## DB2-01: Re-run of DB-01 with the v2 seed

**What is tested:** That query 1 in `database/queries.sql` still works after the seed was extended on 2026-11-28 (9 categories, items 13–22).

**How it is run:** After a fresh run of `database/setup.sql` followed by `database/seed.sql`, in Database Client (only query 1 in `database/queries.sql` selected and run, the same query as DB-01).

**Expected result:**
- 22 rows, one per item in the seed. No item is lost in the inner JOIN, because `depot_id` and `category_id` are `NOT NULL` foreign keys.
- All statuses are included, also `maintenance` (item 8) and `retired` (item 12), since the query does not filter on status.
- `city` and `category_name` show names, not ids.
- Sorted by city, and by price ascending within each city. Göteborg: 200.00, 325.00, 350.00, 375.00, 450.00, 550.00.

**Actual result (2026-12-04):** As expected.
- 22 rows, including item 8 (`maintenance`) and item 12 (`retired`).
- Sorted by city, with prices ascending within each city.
- The new items 13–22 and the new categories are joined correctly, so the extended seed did not break the query.

---

## DB2-02: Privileges of the application user

**What is tested:** That `nordicrent_app_user` only has the privileges the v2 routes need (decision 6 in `PROJECT_PLAN_V2.md`): `UPDATE` on `bookings`, and on `customers` only `SELECT (customer_id, deleted_at)`, so the API can check that a customer exists and is not anonymized, but never read personal data.

**How it is run:** After a fresh run of `database/setup.sql` followed by `database/seed.sql`. The test has to run **as the application user**, not as root: root may do everything, so it would prove nothing. Logged in from the terminal (password = `DB_PASSWORD` in `.env`):

```bash
podman exec -it mysql mysql -u nordicrent_app_user -p nordicrent_api
```

Then, one statement at a time:

```sql
-- Proves which account is tested.
SELECT CURRENT_USER();

-- Allowed:
SELECT customer_id FROM customers WHERE customer_id = 1;
SELECT customer_id, deleted_at FROM customers WHERE customer_id IN (1, 8);
UPDATE bookings SET status = status WHERE booking_id = 1;  -- writes the same value, changes nothing

-- Denied:
SELECT first_name, email FROM customers;
SELECT * FROM customers;
DELETE FROM bookings WHERE booking_id = 1;
UPDATE booking_lines SET daily_price = 0;
```

The denied statements cannot change any data: MySQL checks the privileges before the statement runs.

**Expected result:**
- `CURRENT_USER()` shows `nordicrent_app_user@%`.
- The three allowed statements run without errors.
- The four denied statements are stopped with `ERROR 1142` (no privilege on the table) or `ERROR 1143` (no privilege on the column).

**Actual result (2026-12-04):** As expected.

| Statement | Result | Why |
|---|---|---|
| `SELECT CURRENT_USER()` | `nordicrent_app_user@%` | the right account is tested |
| `SELECT customer_id FROM customers ...` | 1 row | column privilege `SELECT (customer_id, deleted_at)` |
| `SELECT customer_id, deleted_at ... IN (1, 8)` | 2 rows: 1 → `NULL`, 8 → `2026-09-30 10:15:00` | same column privilege (added after the first run, see below) |
| `UPDATE bookings SET status = status ...` | OK, 1 row matched, 0 changed | `UPDATE` on `bookings` (new in v2) |
| `SELECT first_name, email FROM customers` | `ERROR 1143 (42000): SELECT command denied ... for column 'first_name' in table 'customers'` | no privilege on the personal data columns |
| `SELECT * FROM customers` | `ERROR 1142 (42000): SELECT command denied ... for table 'customers'` | `*` asks for every column, the user only has two |
| `DELETE FROM bookings WHERE booking_id = 1` | `ERROR 1142 (42000): DELETE command denied ... for table 'bookings'` | no `DELETE` anywhere (soft delete and status changes instead) |
| `UPDATE booking_lines SET daily_price = 0` | `ERROR 1142 (42000): UPDATE command denied ... for table 'booking_lines'` | lines are only `SELECT, INSERT`: a price snapshot is never changed |

The error messages say `'nordicrent_app_user'@'localhost'` because they show where the connection came from (inside the container). `CURRENT_USER()` shows the account MySQL matched, `'%'` = any host.

**Change after the first run (2026-12-04):** the first run had only `SELECT (customer_id)`. When `POST /api/bookings` was tested, the anonymized customer 8 could still get a new booking (`201`), because the API could see that the row exists but not that it is anonymized. The privilege was extended to `SELECT (customer_id, deleted_at)` in `setup.sql`, and the customer check in `BookingRepository.create` became `WHERE customer_id = ? AND deleted_at IS NULL`. `deleted_at` is not personal data, only a timestamp that says the personal data has been removed. After a new run of `setup.sql` + `seed.sql`:
- `SELECT customer_id, deleted_at` as the application user → 2 rows (see the table).
- `SELECT first_name FROM customers` as the application user → still `ERROR 1143`.
- `POST /api/bookings` with `"customerId": 8` → `400 INVALID_CUSTOMER`, and the number of bookings is the same before and after (16), so nothing was saved.

**Decision after the test:** the API can check that a customer exists and is not anonymized (`customer_id`, `deleted_at`) without being able to read names, emails or phone numbers. If the code ever tries, MySQL stops it even if the JavaScript has a bug.

---

## DB2-03: Booking status change in one transaction

**What is tested:** `PATCH /api/bookings/:id/status` (decision 8). The booking status and the status of its items change together, all or nothing: `active` → items become `rented`, `returned` → items become `available`.

**Allowed changes (decision 8):** `confirmed` → `active` (picked up), `confirmed` → `cancelled`, `active` → `returned`. Everything else → `409 INVALID_STATUS_TRANSITION`.

**How it is run:** After a fresh run of `database/setup.sql` followed by `database/seed.sql`, with the API running. Starting point in the seed: booking 16 is `confirmed` (item 5, `available`), booking 14 is `confirmed` (item 11), booking 13 is `active` (items 4 and 11, both `rented`). Each step is a `PATCH` and the item is checked afterwards with `GET /api/equipment/:id`:

```bash
# PATCH helper: booking id, then the new status
patch() {
  curl -i -X PATCH http://localhost:3000/api/bookings/$1/status \
    -H "Content-Type: application/json" -d "{\"status\": \"$2\"}"
}

patch 16 active      # 1
patch 16 active      # 2
patch 16 cancelled   # 3
patch 16 returned    # 4
patch 16 active      # 5
patch 14 active      # 6  item 11 is still rented in booking 13
patch 13 returned    # 7
patch 14 active      # 8  item 11 is back in the depot

curl http://localhost:3000/api/equipment/5   # after step 1 and step 4
curl http://localhost:3000/api/equipment/11  # after step 6, 7 and 8
```

**Expected result:**
- A change that is allowed gives `200` with the updated booking, and the items follow: `active` → `unavailable` (`rented` in the database), `returned` → `available`.
- A change that is not allowed gives `409` and nothing changes, neither the booking nor its items.
- A booking cannot become `active` while one of its items is not in the depot: `409 EQUIPMENT_UNAVAILABLE`, and the rollback leaves the booking `confirmed`.

**Actual result (2026-12-04):** As expected.

| # | Change | Response | Items afterwards |
|---|---|---|---|
| 1 | 16: `confirmed` → `active` | `200`, `"status": "active"` | 5 → `unavailable` |
| 2 | 16: `active` → `active` | `409 INVALID_STATUS_TRANSITION`: "Cannot change status from active to active" | unchanged |
| 3 | 16: `active` → `cancelled` | `409 INVALID_STATUS_TRANSITION` | unchanged |
| 4 | 16: `active` → `returned` | `200`, `"status": "returned"` | 5 → `available` |
| 5 | 16: `returned` → `active` | `409 INVALID_STATUS_TRANSITION` | unchanged |
| 6 | 14: `confirmed` → `active` | `409 EQUIPMENT_UNAVAILABLE`: "Equipment not available for pickup: 11" | booking 14 still `confirmed`, 11 still `unavailable` |
| 7 | 13: `active` → `returned` | `200` | 4 and 11 → `available` (both items of the booking) |
| 8 | 14: `confirmed` → `active` | `200` | 11 → `unavailable` |

Steps 6–8 show the whole chain: item 11 cannot be picked up for booking 14 until booking 13 has returned it. `confirmed` → `cancelled` is tested with the teacher's Postman request `PATCH cancel created booking` on a new booking (see `MANUAL_CHECKS.md`).

**Error found during the test:** the first run of step 1 gave `500`. The terminal showed `ERROR 1142: SELECT with locking clause command denied ... for table 'booking_lines'`. `FOR UPDATE` in a JOIN locks the rows of **every** table in the query, and locking a row requires the right to change it, but the application user only has `SELECT, INSERT` on `booking_lines` (DB2-02). The fix was `FOR UPDATE OF e`, which only locks the `equipment` rows. Nothing had changed after the `500`: the rollback in `catch` undid the transaction.

---

## DB2-04: Concurrent bookings of the same item

**What is tested:** The known limitation from v1 (see Transaction design in the README): two bookings of the same item at the same moment could both pass the overlap check. In v2 the item's row is locked with `SELECT … FOR UPDATE`, so the second booking has to wait and then gets `409`.

**How it is run:** _To be filled in._

**Expected result:** _To be filled in._

**Actual result:** _Not run yet._
