const BookingRepository = require('../src/repositories/bookingRepository');

const input = {
  customerId: 1,
  startDate: '2026-07-10',
  endDate: '2026-07-12',
  equipmentIds: [4],
};

// A fake database connection. Each result is the answer to one SQL query, in order.
function makeRepository(...results) {
  const connection = {
    beginTransaction: jest.fn(),
    execute: jest.fn(),
    commit: jest.fn(),
    rollback: jest.fn(),
    release: jest.fn(),
  };
  results.forEach((result) => connection.execute.mockResolvedValueOnce(result));
  const pool = { getConnection: jest.fn().mockResolvedValue(connection) };

  return { connection, repository: new BookingRepository(pool) };
}

function expectUndone(connection) {
  expect(connection.rollback).toHaveBeenCalledTimes(1);
  expect(connection.commit).not.toHaveBeenCalled();
  expect(connection.release).toHaveBeenCalledTimes(1);
}

describe('create', () => {
  test('saves a valid booking and commits', async () => {
    const { connection, repository } = makeRepository(
      [[{ customer_id: 1 }]],                       // the customer exists
      [[{ equipment_id: 4, status: 'available' }]], // the equipment exists
      [[]],                                         // no other booking
      [{ insertId: 17 }],                           // booking saved
      [{ affectedRows: 1 }],                        // booking line saved
    );

    expect(await repository.create(input)).toBe(17);

    expect(connection.commit).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
  });

  test('an unknown customer gives 400 and nothing is saved', async () => {
    const { connection, repository } = makeRepository([[]]);

    await expect(repository.create(input))
      .rejects.toMatchObject({ status: 400, code: 'INVALID_CUSTOMER' });
    expectUndone(connection);
  });

  test('unknown equipment gives 400 and nothing is saved', async () => {
    const { connection, repository } = makeRepository([[{ customer_id: 1 }]], [[]]);

    await expect(repository.create(input))
      .rejects.toMatchObject({ status: 400, code: 'INVALID_EQUIPMENT' });
    expectUndone(connection);
  });

  test('equipment in maintenance gives 409 and nothing is saved', async () => {
    const { connection, repository } = makeRepository(
      [[{ customer_id: 1 }]],
      [[{ equipment_id: 4, status: 'maintenance' }]],
    );

    await expect(repository.create(input))
      .rejects.toMatchObject({ status: 409, code: 'EQUIPMENT_UNAVAILABLE' });
    expectUndone(connection);
  });

  test('equipment that is already booked gives 409 and nothing is saved', async () => {
    const { connection, repository } = makeRepository(
      [[{ customer_id: 1 }]],
      [[{ equipment_id: 4, status: 'available' }]],
      [[{ equipment_id: 4 }]],                      // booked by someone else
    );

    await expect(repository.create(input))
      .rejects.toMatchObject({ status: 409, code: 'BOOKING_CONFLICT' });
    expectUndone(connection);
  });
});

describe('changeStatus', () => {
  test('a returned booking cannot be cancelled', async () => {
    const { connection, repository } = makeRepository([[{ status: 'returned' }]]);

    await expect(repository.changeStatus(1, 'cancelled', ['confirmed']))
      .rejects.toMatchObject({ status: 409, code: 'INVALID_STATUS_TRANSITION' });
    expectUndone(connection);
  });

  test('a booking cannot start when the equipment is not in the depot', async () => {
    const { connection, repository } = makeRepository(
      [[{ status: 'confirmed' }]],
      [[{ equipment_id: 4, status: 'rented' }]],
    );

    await expect(repository.changeStatus(1, 'active', ['confirmed']))
      .rejects.toMatchObject({ status: 409, code: 'EQUIPMENT_UNAVAILABLE' });
    expectUndone(connection);
  });

  test('a confirmed booking can be cancelled', async () => {
    const { connection, repository } = makeRepository(
      [[{ status: 'confirmed' }]],
      [{ affectedRows: 1 }],
    );

    await repository.changeStatus(1, 'cancelled', ['confirmed']);

    expect(connection.commit).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
  });
});

describe('when rollback fails', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('create still gives the original error', async () => {
    const { connection, repository } = makeRepository([[]]); // unknown customer
    connection.rollback.mockRejectedValue(new Error('Connection lost'));

    await expect(repository.create(input))
      .rejects.toMatchObject({ status: 400, code: 'INVALID_CUSTOMER' });
    expect(connection.release).toHaveBeenCalledTimes(1);
  });
});

  test('changeStatus still gives the original error', async () => {
    const { connection, repository } = makeRepository([[]]); // unknown booking
    connection.rollback.mockRejectedValue(new Error('Connection lost'));

    await expect(repository.changeStatus(999, 'cancelled', ['confirmed']))
      .rejects.toMatchObject({ status: 404, code: 'BOOKING_NOT_FOUND' });
    expect(connection.release).toHaveBeenCalledTimes(1);
  });