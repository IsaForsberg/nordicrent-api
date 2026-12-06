'use strict';

const ApiError = require('../utils/ApiError');

const REPORT_FIELDS = ['equipmentId', 'notes', 'checklist', 'damageFlag'];
const MAX_NOTES = 1000;       // same limit as v1
const MAX_CHECKLIST = 20;     // own choice: a realistic inspection list
const MAX_ITEM_LENGTH = 100;  // own choice: one short check per item
const MAX_ID = 2147483647;    // signed INT in MySQL, same limit as parseId

function invalid(message) {
  return new ApiError(400, 'VALIDATION_ERROR', message);
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateReportBody(body) {
  if (!isObject(body)) {
    throw invalid('The request body must be a JSON object');
  }

  const unknown = Object.keys(body).filter((key) => !REPORT_FIELDS.includes(key));
  if (unknown.length > 0) {
    throw invalid(`Unknown field(s): ${unknown.join(', ')}`);
  }
  const missing = REPORT_FIELDS.filter((key) => body[key] === undefined);
  if (missing.length > 0) {
    throw invalid(`Missing field(s): ${missing.join(', ')}`);
  }

  if (!Number.isInteger(body.equipmentId) || body.equipmentId < 1 || body.equipmentId > MAX_ID) {
    throw invalid('equipmentId must be a positive integer');
  }

  if (typeof body.notes !== 'string' || body.notes.trim().length === 0) {
    throw invalid('notes must be a non-empty text');
  }
  const notes = body.notes.trim();
  if (notes.length > MAX_NOTES) {
    throw invalid(`notes can be at most ${MAX_NOTES} characters`);
  }

  // Length check first: every() on an empty list is always true.
  if (!Array.isArray(body.checklist)
    || body.checklist.length < 1
    || body.checklist.length > MAX_CHECKLIST) {
    throw invalid(`checklist must be a list with 1 to ${MAX_CHECKLIST} items`);
  }
  const allText = body.checklist.every((item) =>
    typeof item === 'string'
    && item.trim().length > 0
    && item.trim().length <= MAX_ITEM_LENGTH);
  if (!allText) {
    throw invalid(`Every checklist item must be a non-empty text (max ${MAX_ITEM_LENGTH} characters)`);
  }

  if (typeof body.damageFlag !== 'boolean') {
    throw invalid('damageFlag must be true or false');
  }

  return {
    equipmentId: body.equipmentId,
    notes,
    checklist: body.checklist.map((item) => item.trim()),
    damageFlag: body.damageFlag
  };
}

module.exports = { validateReportBody };