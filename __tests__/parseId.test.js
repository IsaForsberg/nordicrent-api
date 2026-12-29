const parseId = require('../src/utils/parseId');

test.each(['0', '-1', 'abc', '1.5', '2147483648'])('rejects id %s', (raw) => {
  expect(() => parseId(raw)).toThrow('The id must be a positive integer');
});

test('returns the id as a number', () => {
  expect(parseId('5')).toBe(5);
});

test('accepts the largest allowed id', () => {
  expect(parseId('2147483647')).toBe(2147483647);
});