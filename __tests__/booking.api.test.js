const request = require('supertest');
const createApp = require('../src/app');

const body = {
  customerId: 1,
  startDate: '2026-07-10',
  endDate: '2026-07-12',
  items: [{ equipmentId: 4, quantity: 1 }],
};

const bookingRow = {
  booking_id: 17,
  customer_id: 1,
  start_date: '2026-07-10',
  end_date: '2026-07-12',
  status: 'confirmed',
};

let connection; // used inside transactions
let pool;       // used for ordinary queries
let app;

beforeEach(() => {
  connection = {
    beginTransaction: jest.fn(),
    execute: jest.fn(),
    commit: jest.fn(),
    rollback: jest.fn(),
    release: jest.fn(),
  };
  pool = {
    execute: jest.fn(),
    getConnection: jest.fn().mockResolvedValue(connection),
  };
  app = createApp({ pool });
});

test('POST returns 201 and the new booking', async () => {
  connection.execute
    .mockResolvedValueOnce([[{ customer_id: 1 }]])
    .mockResolvedValueOnce([[{ equipment_id: 4, status: 'available' }]])
    .mockResolvedValueOnce([[]])
    .mockResolvedValueOnce([{ insertId: 17 }])
    .mockResolvedValueOnce([{ affectedRows: 1 }]);
  pool.execute
    .mockResolvedValueOnce([[bookingRow]])
    .mockResolvedValueOnce([[{ equipment_id: 4 }]]);

  const response = await request(app).post('/api/bookings').send(body);

  expect(response.status).toBe(201);
  expect(response.headers.location).toBe('/api/bookings/17');
  expect(response.body).toEqual({ id: 17, ...body, status: 'confirmed' });
});

test('POST returns 409 when the equipment is already booked', async () => {
  connection.execute
    .mockResolvedValueOnce([[{ customer_id: 1 }]])
    .mockResolvedValueOnce([[{ equipment_id: 4, status: 'available' }]])
    .mockResolvedValueOnce([[{ equipment_id: 4 }]]);

  const response = await request(app).post('/api/bookings').send(body);

  expect(response.status).toBe(409);
  expect(response.body.error.code).toBe('BOOKING_CONFLICT');
  expect(connection.commit).not.toHaveBeenCalled();
});

test('POST with invalid dates returns 400 without using the database', async () => {
  const response = await request(app)
    .post('/api/bookings')
    .send({ ...body, endDate: '2026-07-10' });

  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe('VALIDATION_ERROR');
  expect(pool.getConnection).not.toHaveBeenCalled();
});

test('PATCH status returns 409 when the change is not allowed', async () => {
  connection.execute.mockResolvedValueOnce([[{ status: 'returned' }]]);

  const response = await request(app)
    .patch('/api/bookings/17/status')
    .send({ status: 'cancelled' });

  expect(response.status).toBe(409);
  expect(response.body.error.code).toBe('INVALID_STATUS_TRANSITION');
});