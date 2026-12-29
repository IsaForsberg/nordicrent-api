const request = require('supertest');
const createApp = require('../src/app');

const app = createApp({});

test('GET /api/health returns 200', async () => {
  const response = await request(app).get('/api/health');

  expect(response.status).toBe(200);
  expect(response.body).toEqual({ status: 'ok' });
});

test('an id that is not a number returns 400', async () => {
  const response = await request(app).get('/api/equipment/abc');

  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe('INVALID_ID');
});

test('an unknown route returns 404', async () => {
  const response = await request(app).get('/api/unknown');

  expect(response.status).toBe(404);
  expect(response.body.error.code).toBe('NOT_FOUND');
});

test('broken JSON returns 400', async () => {
  const response = await request(app)
    .post('/api/equipment')
    .set('Content-Type', 'application/json')
    .send('{"name":');

  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe('INVALID_JSON');
});

test('a body that is not JSON returns 415', async () => {
  const response = await request(app)
    .post('/api/equipment')
    .set('Content-Type', 'text/plain')
    .send('hello');

  expect(response.status).toBe(415);
  expect(response.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
});

test('a body larger than 16 kB returns 413', async () => {
  const response = await request(app)
    .post('/api/equipment')
    .send({ name: 'x'.repeat(20000) });

  expect(response.status).toBe(413);
  expect(response.body.error.code).toBe('BODY_TOO_LARGE');
});

test('a malformed URL returns 400', async () => {
  const response = await request(app).get('/api/equipment/%');

  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe('INVALID_URL');
});

test('an unsupported charset returns 415', async () => {
  const response = await request(app)
    .post('/api/equipment')
    .set('Content-Type', 'application/json; charset=latin5')
    .send('{}');

  expect(response.status).toBe(415);
  expect(response.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
});