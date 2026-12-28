const { validateEquipmentBody } = require('../src/validators/equipmentValidator');

const validBody = {
  name: 'Touring Kayak',
  category: 'Water sports',
  depot: 'Malmö',
  dailyRate: 349,
  status: 'available',
};

test.each([0, -2, '10', NaN, 100000])('rejects dailyRate %s', (dailyRate) => {
  expect(() => validateEquipmentBody({ ...validBody, dailyRate })).toThrow('dailyRate must be');
});

test.each([0.01, 99999.99])('accepts dailyRate %s', (dailyRate) => {
  const result = validateEquipmentBody({ ...validBody, dailyRate });
  expect(result.dailyRate).toBe(dailyRate);
});

test('rejects dailyRate with more than two decimals', () => {
  expect(() => validateEquipmentBody({ ...validBody, dailyRate: 10.555 }))
  .toThrow('dailyRate can have at most two decimals');
});

test('rejects a status that is not available or unavailable', () => {
  expect(() => validateEquipmentBody({ ...validBody, status: 'rented' }))
    .toThrow('status must be one of');
});

test('rejects an unknown field', () => {
  expect(() => validateEquipmentBody({ ...validBody, color: 'red' }))
    .toThrow('Unknown field(s): color');
});

test('rejects a body with missing fields', () => {
  expect(() => validateEquipmentBody({ name: 'Touring Kayak' }))
    .toThrow('Missing field(s)');
});

test('PATCH accepts only the price', () => {
  const result = validateEquipmentBody({ dailyRate: 299 }, { partial: true });
  expect(result).toEqual({ dailyRate: 299 });
});

test('PATCH rejects an empty body', () => {
  expect(() => validateEquipmentBody({}, { partial: true }))
    .toThrow('Send at least one field to update');
});