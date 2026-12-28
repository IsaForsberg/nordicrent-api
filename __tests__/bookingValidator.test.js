const { validateBookingBody } = require('../src/validators/bookingValidator');

const validBooking = {
  customerId: 1,
  startDate: '2026-07-10',
  endDate: '2026-07-12',
  items: [{ equipmentId: 1, quantity: 1 }],
};

// Skapar en lista med så många artiklar som count säger
function makeItems(count) {
  return Array.from({ length: count }, (_, i) => ({ equipmentId: i + 1, quantity: 1 }));
}

test.each(['2026-07-09', '2026-07-10'])('rejects endDate %s', (endDate) => {
  expect(() => validateBookingBody({ ...validBooking, endDate })).toThrow('endDate must be after startDate');
});

test('accepts an endDate one day after startDate', () => {
  const result = validateBookingBody({ ...validBooking, endDate: '2026-07-11' });
  expect(result.endDate).toBe('2026-07-11');
});

test.each(['2026-02-31', '2026-13-01'])('rejects startDate %s', (startDate) => {
  expect(() => validateBookingBody({ ...validBooking, startDate }))
    .toThrow('startDate is not a real date');
});

test.each([0, 11])('rejects %s items', (count) => {
  expect(() => validateBookingBody({ ...validBooking, items: makeItems(count) }))
    .toThrow('items must be a list with 1 to 10 items');
});

test.each([1, 10])('accepts %s items', (count) => {
  const result = validateBookingBody({ ...validBooking, items: makeItems(count) });
  expect(result.equipmentIds).toHaveLength(count);
});

test('rejects the same equipment twice in one booking', () => {
  const items = [
    { equipmentId: 1, quantity: 1 },
    { equipmentId: 1, quantity: 1 },
  ];

  expect(() => validateBookingBody({ ...validBooking, items }))
    .toThrow('The same equipmentId can only be booked once');
});