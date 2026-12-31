const request = require('supertest');
const createApp = require('../src/app');

// En rad så som MySQL skickar den
const kayakRow = {
  equipment_id: 1,
  model_name: 'Touring Kayak',
  category_name: 'Water sports',
  depot_name_city: 'NordicRent Hamnen, Göteborg',
  current_daily_price: '349.00',
  status: 'rented',
};

let pool;
let app;

beforeEach(() => {
  pool = { execute: jest.fn() };
  app = createApp({ pool });
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('GET /api/equipment returns 200 and a list', async () => {
  pool.execute.mockResolvedValue([[kayakRow]]);

  const response = await request(app).get('/api/equipment');

  expect(response.status).toBe(200);
  expect(response.body).toEqual([{
    id: 1,
    name: 'Touring Kayak',
    category: 'Water sports',
    depot: 'NordicRent Hamnen, Göteborg',
    dailyRate: 349,
    status: 'unavailable',
  }]);
});

test('GET /api/equipment/999 returns 404 when it does not exist', async () => {
  pool.execute.mockResolvedValue([[]]);

  const response = await request(app).get('/api/equipment/999');

  expect(response.status).toBe(404);
  expect(response.body.error.code).toBe('EQUIPMENT_NOT_FOUND');
});

test('a database error returns 500 without private details', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  pool.execute.mockRejectedValue(new Error('Access denied for user nordicrent'));

  const response = await request(app).get('/api/equipment');

  expect(response.status).toBe(500);
  expect(response.body).toEqual({
    error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
  });
});

test('DELETE returns 204 and an empty body', async () => {
  pool.execute
    .mockResolvedValueOnce([[{ ...kayakRow, status: 'available' }]]) // finns den?
    .mockResolvedValueOnce([{ affectedRows: 1 }]);                   // en rad ändrad

  const response = await request(app).delete('/api/equipment/1');

  expect(response.status).toBe(204);
  expect(response.text).toBe('');
});

test('DELETE returns 409 when the equipment is rented', async () => {
  pool.execute.mockResolvedValueOnce([[kayakRow]]); // status: 'rented'

  const response = await request(app).delete('/api/equipment/1');

  expect(response.status).toBe(409);
  expect(response.body.error.code).toBe('EQUIPMENT_RENTED');
  expect(pool.execute).toHaveBeenCalledTimes(1); // bara frågan, ingen borttagning
});

test('POST returns 201 and the location of the new equipment', async () => {
  pool.execute
    .mockResolvedValueOnce([[{ category_id: 2 }]]) // kategorins id
    .mockResolvedValueOnce([[{ depot_id: 3 }]])    // depåns id
    .mockResolvedValueOnce([{ insertId: 1 }])      // sparad med id 1
    .mockResolvedValueOnce([[{ ...kayakRow, status: 'available' }]]); // hämta den

  const response = await request(app).post('/api/equipment').send({
    name: 'Touring Kayak',
    category: 'Water sports',
    depot: 'NordicRent Hamnen, Göteborg',
    dailyRate: 349,
    status: 'available',
  });

  expect(response.status).toBe(201);
  expect(response.headers.location).toBe('/api/equipment/1');
});