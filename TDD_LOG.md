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