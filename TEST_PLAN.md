# Test plan: NordicRent v3

## Baseline

- **Version:** API v2, git tag `v2-start`. See [`STARTING_POINT_V3.md`](STARTING_POINT_V3.md).
- **Worked before v3:** 15 routes for equipment, bookings, categories, depots and condition reports.
- **Limitation:** v2 was only tested by hand, so every change meant checking everything again.

## Why I selected these cases

I did not write a test for every route. I chose the rules where a mistake would hurt the customer or the company most.

| Area | Risk / rule | Level | Cases | Why it matters |
|---|---|---|---|---|
| Bookings | an item cannot be booked twice | unit, HTTP | positive, negative | the most serious mistake for a rental company |
| Booking dates | the end date must be after the start date | unit, HTTP | before, same day, day after | the price is per day, so 0 days is not possible |
| Transactions | an error saves nothing and releases the connection | unit | positive, negative | half a booking would block equipment |
| Status changes | only allowed changes | unit, HTTP | positive, negative | nobody can return something that was never picked up |
| Rented equipment | cannot be removed or set to available | unit, HTTP | negative | the customer still has it |
| Price | over 0, at most 99999.99, two decimals | unit | boundaries, wrong type | wrong prices cost money |
| Reports | the equipment must exist in MySQL | unit, HTTP | positive, negative | MongoDB has no foreign key that stops it |
| Errors | the client never sees database details | HTTP | 400, 404, 409, 413, 415, 500 | security, and clear answers |

## Test environment

- **Node:** v24.16.0, **Jest** 30 and **Supertest** 7.
- **Commands:** `npm test` and `npm run test:coverage`.
- **Mocked:** the MySQL pool, the MongoDB collection and, in the service tests, the repositories. This makes the tests fast, and I can simulate a database that is down.
- **Test database:** none. `createApp()` receives its connections from outside, and only `server.js` opens the real ones. The tests never load `server.js`, so they cannot change real data.

## Results

71 tests in 11 files, all passed (2026-12-31): 48 unit tests and 23 HTTP tests. Coverage: 83 % of the lines.

I use coverage to find rules that no test runs, not as a goal. A line can run without any test checking the result.

## What these tests do not prove

- That the SQL is correct, or that MySQL really undoes a transaction. `rollback()` is a mock, so the tests only show that my code calls it.
- That `FOR UPDATE` stops two bookings at the same moment. That was tested by hand in v2 (DB2-04 in [`DATABASE_TESTS_V2.md`](DATABASE_TESTS_V2.md)).
- That the frontend works. It is checked by hand.

**Not tested automatically:** categories and depots (they only read data), filters and sorting.

**Remaining risk:** if a column is renamed in the database, the mocks still give the old name and the tests stay green. An integration test against a separate test database would find that.