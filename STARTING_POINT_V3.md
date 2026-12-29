# Starting point: from API v2 to v3

This project builds on my NordicRent API v2 from the course *API Development & REST API* (last commit 2026-12-14). That version is saved as the git tag **`v2-start`**, so it can always be compared with the current code:

```bash
git checkout v2-start      # look at v2
git checkout v3-tests      # back to v3
git diff --stat v2-start v3-tests
```

v3 is built in the same repository from 2026-12-28. It adds automated tests. The API itself should behave the same as before.

---

## 1. What existed before (v2, tag `v2-start`)

- **15 routes** for health, equipment, categories, depots, bookings and condition reports.
- **Structure:** route → service → repository. The services get their repositories through the constructor (dependency injection).
- **Databases:** MySQL for equipment and bookings, MongoDB for condition reports.
- **Error format:** `{ "error": { "code": "...", "message": "..." } }` everywhere.
- **Frontend** in `public/` and API documentation at `/api-docs`.

### How v2 was tested

Only by hand: Postman (`MANUAL_CHECKS.md`) and SQL in the terminal (`DATABASE_TESTS_V2.md`). There were no automated tests, so every change meant checking everything manually again.

---

## 2. What v3 adds

| Part | Plan |
|---|---|
| Validators and `parseId` | unit tests with valid, invalid and boundary values |
| Routes | HTTP tests with Supertest |
| Services | unit tests with mocked repositories |
| `createApp` | refactored to receive its database connections from outside |
| Booking rules | moved from `BookingRepository` to pure functions |
| Small improvements | built test-first, see `TDD_LOG.md` |

### Known weaknesses in v2

| v2 | Goal in v3 |
|---|---|
| a malformed URL, for example `/api/equipment/%`, gives `500` | `400`, the client sent something wrong |
| an unsupported charset in `Content-Type` gives `500` | `415` |
| if `rollback()` fails, the original error is lost | the original error is kept |

---

## 3. What does not change

- The 15 routes, their field names, status codes and error format, except the weaknesses above.
- The database tables and the MongoDB collection.
- The frontend. It is not rebuilt in React.
- My own rules, for example that a booking must be at least one day.