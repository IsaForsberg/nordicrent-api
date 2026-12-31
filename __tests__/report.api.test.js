const request = require('supertest');
const createApp = require('../src/app');

const body = {
  equipmentId: 1,
  notes: 'Small scratch on the hull',
  checklist: ['Hull checked', 'Paddle included'],
  damageFlag: true,
};

let pool;       // fake MySQL
let collection; // fake MongoDB
let app;

beforeEach(() => {
  pool = { execute: jest.fn() };
  collection = {
    insertOne: jest.fn().mockResolvedValue({ insertedId: 'abc123' }),
  };
  app = createApp({ pool, reportsCollection: () => collection });
});

test('POST saves the report and returns 201', async () => {
  pool.execute.mockResolvedValue([[{ equipment_id: 1 }]]); // the equipment exists

  const response = await request(app).post('/api/reports').send(body);

  expect(response.status).toBe(201);
  expect(response.body).toMatchObject({ id: 'abc123', ...body });
  expect(collection.insertOne).toHaveBeenCalledTimes(1);
});

test('POST returns 404 when the equipment does not exist', async () => {
  pool.execute.mockResolvedValue([[]]);

  const response = await request(app).post('/api/reports').send(body);

  expect(response.status).toBe(404);
  expect(collection.insertOne).not.toHaveBeenCalled();
});

test.each([
  ['notes', '   '],
  ['checklist', []],
  ['damageFlag', 'yes'],
])('POST rejects an invalid %s', async (field, value) => {
  const response = await request(app)
    .post('/api/reports')
    .send({ ...body, [field]: value });

  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe('VALIDATION_ERROR');
  expect(collection.insertOne).not.toHaveBeenCalled();
});