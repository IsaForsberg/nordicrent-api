'use strict';

function positiveId(value) {
  return /^[1-9]\d*$/.test(String(value ?? ''))
    && Number.isSafeInteger(Number(value));
}

function isObject(value) {
  return value !== null
    && typeof value === 'object'
    && !Array.isArray(value);
}

function validReport(body) {
  return isObject(body)
    && positiveId(body.equipmentId)
    && typeof body.notes === 'string'
    && body.notes.trim().length > 0
    && body.notes.trim().length <= 1000
    && isObject(body.checklist)
    // Length check first: every() on an empty list is always true.
    && Object.values(body.checklist).length >= 1
    && Object.values(body.checklist).every(item => typeof item === 'boolean')
    && typeof body.damageFlag === 'boolean';
}

module.exports = {
  positiveId,
  isObject,
  validReport
};