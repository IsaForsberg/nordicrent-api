const { validateBookingBody } = require('../src/validators/bookingValidator');

const validBooking = {
  customerId: 1,
  startDate: '2026-07-10',
  endDate: '2026-07-12',
  items: [{ equipmentId: 1, quantity: 1 }],
};

test.each(['2026-07-09', '2026-07-10'])('rejects endDate %s', (endDate) => {
  expect(() => validateBookingBody({ ...validBooking, endDate })).toThrow('endDate must be after startDate');
});

test('accepts an endDate one day after startDate', () => {
  const result = validateBookingBody({ ...validBooking, endDate: '2026-07-11' });
  expect(result.endDate).toBe('2026-07-11');
});