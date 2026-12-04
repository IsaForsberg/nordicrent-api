'use strict';

const ApiError = require('../utils/ApiError');

const BOOKING_FIELDS = ['customerId', 'startDate', 'endDate', 'items'];
const ITEM_FIELDS = ['equipmentId', 'quantity'];
const MAX_ITEMS = 10;       // every item = queries inside the transaction
const MAX_ID = 2147483647;  // signed INT in MySQL, same limit as parseId

const BOOKING_STATUSES = ['confirmed', 'active', 'returned', 'cancelled'];

function invalid(message) {
  return new ApiError(400, 'VALIDATION_ERROR', message);
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validId(value, field) {
  if (!Number.isInteger(value) || value < 1 || value > MAX_ID) {
    throw invalid(`${field} must be a positive integer`);
  }
  return value;
}

// Format YYYY-MM-DD AND a real day: 2026-02-31 is rejected.
function validDate(value, field) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw invalid(`${field} must be a date in the format YYYY-MM-DD`);
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw invalid(`${field} is not a real date`);
  }
  return value;
}

function validateBookingBody(body) {
  if (!isObject(body)) {
    throw invalid('The request body must be a JSON object');
  }

  const unknown = Object.keys(body).filter((key) => !BOOKING_FIELDS.includes(key));
  if (unknown.length > 0) {
    throw invalid(`Unknown field(s): ${unknown.join(', ')}`);
  }
  const missing = BOOKING_FIELDS.filter((key) => body[key] === undefined);
  if (missing.length > 0) {
    throw invalid(`Missing field(s): ${missing.join(', ')}`);
  }

  const customerId = validId(body.customerId, 'customerId');
  const startDate = validDate(body.startDate, 'startDate');
  const endDate = validDate(body.endDate, 'endDate');
  // Same format YYYY-MM-DD, so text comparison gives the right order.
  if (endDate <= startDate) {
    throw invalid('endDate must be after startDate (at least one day)');
  }

  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > MAX_ITEMS) {
    throw invalid(`items must be a list with 1 to ${MAX_ITEMS} items`);
  }

  const equipmentIds = [];
  for (const [index, item] of body.items.entries()) {
    if (!isObject(item) || !Object.keys(item).every((key) => ITEM_FIELDS.includes(key))) {
      throw invalid(`items[${index}] must be an object with equipmentId and quantity`);
    }
    equipmentIds.push(validId(item.equipmentId, `items[${index}].equipmentId`));
    if (item.quantity !== 1) {
      throw invalid(`items[${index}].quantity must be 1 (one row per physical item)`);
    }
  }

  // No duplicates: a Set removes them, so a smaller Set means the same item twice.
  if (new Set(equipmentIds).size !== equipmentIds.length) {
    throw invalid('The same equipmentId can only be booked once per booking');
  }

  return { customerId, startDate, endDate, equipmentIds };
}

// PATCH /:id/status: only { "status": "..." } with a known status.
function validateBookingStatusBody(body) {
  if (!isObject(body)) {
    throw invalid('The request body must be a JSON object');
  }
  const unknown = Object.keys(body).filter((key) => key !== 'status');
  if (unknown.length > 0) {
    throw invalid(`Unknown field(s): ${unknown.join(', ')}`);
  }
  if (!BOOKING_STATUSES.includes(body.status)) {
    throw invalid(`status must be one of: ${BOOKING_STATUSES.join(', ')}`);
  }
  return body.status;
}

module.exports = { validateBookingBody, validateBookingStatusBody };