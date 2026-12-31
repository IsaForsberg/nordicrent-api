# TDD log: NordicRent v3

## Cycle 1: client errors should not give 500 (2026-12-29)

### Behaviour

- **Problem in v2:** `GET /api/equipment/%` returned `500 INTERNAL_ERROR`. The URL is malformed, so the client made the mistake and should get a `400`.
- **Why it matters:** `500` tells the client that the server is broken, and it fills the error log with things that are not our fault.
- **Unchanged from v2:** the routes, the error format `{ "error": { "code", "message" } }` and all other error codes.

### RED

Test in `__tests__/app.test.js`, written before the code (commit `9350f8b`):

```
npm test -- app.test

● a malformed URL returns 400
  Expected: 400
  Received: 500
```

This is the right failure: the route is reached and answers, but `errorHandler` does not recognise a `URIError`, so it ends up in the last `else`.

### GREEN

Smallest change: a new branch in `errorHandler` for `err instanceof URIError` that returns `400 INVALID_URL` (commit `8d1d8ff`).

```
Tests: 51 passed, 51 total
```

### ITERATE

Another client error that gave `500`: an unsupported charset in `Content-Type`.

**RED** (commit `db845c8`):

```
● an unsupported charset returns 415
  Expected: 415
  Received: 500
```

**GREEN** (commit `426a969`): a branch for `err.type === 'charset.unsupported'`. My first attempt compared `err.type` with the wrong text and used the wrong status code, so the test stayed red until both were correct.

```
Tests: 52 passed, 52 total
```

### REFACTOR

Three branches did the same thing with different values. I moved the values to a table, `BODY_ERRORS`, and kept one branch (commit `5eff9f9`).

While doing this I emptied the `URIError` branch by mistake. The test for the malformed URL turned red again, so I found it before I committed.

```
Tests: 52 passed, 52 total
```

### What I learned

- The tests made the refactoring safe: they caught a mistake I did not see myself.
- **Remaining risk:** other errors from Express that I have not thought of still give `500`.


---

## Cycle 2: the original error should survive a failed rollback (2026-12-31)

### Behaviour

- **Problem in v2:** if `rollback()` failed in `BookingRepository`, for example because the connection was lost, that error replaced the original one. The client got `500` instead of the real reason, for example `400 INVALID_CUSTOMER`.
- **Why it matters:** the first error explains what went wrong. Without it, both the client and the error log are misleading.
- **Unchanged from v2:** the SQL, the order of the queries and all error codes.

### RED

Test in `__tests__/bookingRepository.test.js`, where both the customer is unknown and `rollback()` fails (commit `28226fa`):

```
npm test -- bookingRepository

● when rollback fails › create still gives the original error
  - "code": "INVALID_CUSTOMER",
  - "status": 400,
  + [Error: Connection lost]
```

This is the right failure: `throw error` came after `await connection.rollback()`, so it never ran when rollback failed.

### GREEN

Smallest change: a `try/catch` around `rollback()` in `create`, which only logs the second error (commit `2fa6e34`).

```
Tests: 61 passed, 61 total
```

### ITERATE

`changeStatus` had the same problem.

**RED** (commit `2b3323c`):

```
● when rollback fails › changeStatus still gives the original error
  - "code": "BOOKING_NOT_FOUND",
  - "status": 404,
  + [Error: Connection lost]
```

**GREEN** (commit `8df67ca`): the same `try/catch` in `changeStatus`.

```
Tests: 62 passed, 62 total
```

### REFACTOR

The same lines were now in two places, so I moved them to one function, `undo(connection)`.

```
Tests: 62 passed, 62 total
```

### What I learned

- An error in the error handling can hide the real problem.
- **What the tests do not prove:** `rollback()` is a mock. The tests show that my code calls it, not that MySQL really undoes the changes.