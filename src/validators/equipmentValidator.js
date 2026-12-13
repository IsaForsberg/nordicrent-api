'use strict';

const ApiError = require('../utils/ApiError');

const EDITABLE_FIELDS = ['name', 'category', 'depot', 'dailyRate', 'status'];
const API_STATUSES = ['available', 'unavailable'];
const SORT_KEYS = ['name', 'dailyRate', '-dailyRate'];

// Limits from setup.sql, so MySQL never has to reject the value.
const MAX_NAME = 80;      // equipment.model_name VARCHAR(80)
const MAX_CATEGORY = 40;  // categories.name VARCHAR(40)
const MAX_DEPOT = 122;    // depots.name (70) + ', ' + depots.city (50)
const MAX_RATE = 99999.99; // daily_price DECIMAL(7,2)

function invalid(message) {
  return new ApiError(400, 'VALIDATION_ERROR', message);
}

function validText(value, field, maxLength) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw invalid(`${field} must be a non-empty string`);
  }
  const text = value.trim();
  if (text.length > maxLength) {
    throw invalid(`${field} can be at most ${maxLength} characters`);
  }
  return text;
}

function validateEquipmentBody(body, { partial = false } = {}) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw invalid('The request body must be a JSON object');
  }

  const provided = Object.keys(body);
  const unknown = provided.filter((key) => !EDITABLE_FIELDS.includes(key));
  if (unknown.length > 0) {
    throw invalid(`Unknown field(s): ${unknown.join(', ')}`);
  }

  if (partial) {
    if (provided.length === 0) {
      throw invalid('Send at least one field to update');
    }
  } else {
    const missing = EDITABLE_FIELDS.filter((key) => body[key] === undefined);
    if (missing.length > 0) {
      throw invalid(`Missing field(s): ${missing.join(', ')}`);
    }
  }

  const clean = {};

  if (body.name !== undefined) clean.name = validText(body.name, 'name', MAX_NAME);
  if (body.category !== undefined) clean.category = validText(body.category, 'category', MAX_CATEGORY);
  if (body.depot !== undefined) clean.depot = validText(body.depot, 'depot', MAX_DEPOT);

  if (body.dailyRate !== undefined) {
    const rate = body.dailyRate;
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0 || rate > MAX_RATE) {
      throw invalid(`dailyRate must be a number greater than 0 and at most ${MAX_RATE}`);
    }
    if (Math.round(rate * 100) / 100 !== rate) {
      throw invalid('dailyRate can have at most two decimals');
    }
    clean.dailyRate = rate;
  }

  if (body.status !== undefined) {
    if (!API_STATUSES.includes(body.status)) {
      throw invalid(`status must be one of: ${API_STATUSES.join(', ')}`);
    }
    clean.status = body.status;
  }

  return clean;
}

function validateEquipmentQuery(query) {
  const clean = {};

  if (query.sort !== undefined) {
    if (!SORT_KEYS.includes(query.sort)) {
      throw invalid(`sort must be one of: ${SORT_KEYS.join(', ')}`);
    }
    clean.sort = query.sort;
  }

  if (query.status !== undefined) {
    if (!API_STATUSES.includes(query.status)) {
      throw invalid(`status must be one of: ${API_STATUSES.join(', ')}`);
    }
    clean.status = query.status;
  }

  if (query.category !== undefined) clean.category = validText(query.category, 'category', MAX_CATEGORY);
  if (query.depot !== undefined) clean.depot = validText(query.depot, 'depot', MAX_DEPOT);

  return clean;
}

module.exports = { validateEquipmentBody, validateEquipmentQuery };