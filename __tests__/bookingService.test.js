const BookingService = require('../src/services/bookingService');

// En bokning så som repositoryt skickar den
const bookingResult = {
  booking: {
    booking_id: 1,
    customer_id: 5,
    start_date: '2026-07-10',
    end_date: '2026-07-12',
    status: 'confirmed',
  },
  lines: [{ equipment_id: 4 }],
};

let repository;
let service;

beforeEach(() => {
  repository = {
    findById: jest.fn().mockResolvedValue(bookingResult),
    changeStatus: jest.fn().mockResolvedValue(),
  };
  service = new BookingService(repository);
});

test('a booking that does not exist gives 404', async () => {
  repository.findById.mockResolvedValue(null);

  await expect(service.get(999))
    .rejects.toMatchObject({ status: 404, code: 'BOOKING_NOT_FOUND' });
});


test.each([
  ['active', ['confirmed']],
  ['cancelled', ['confirmed']],
  ['returned', ['active']],
])('a booking can only become %s from %j', async (newStatus, allowedFrom) => {
  await service.changeStatus(1, newStatus);

  expect(repository.changeStatus).toHaveBeenCalledWith(1, newStatus, allowedFrom);
});