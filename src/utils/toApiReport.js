'use strict';

// v1 reports stored checklist as an object, e.g. { hull: true, skirt: false }.
// Adapter: turn it into the v2 list of strings so GET always has the same shape.
function toChecklist(checklist) {
  if (Array.isArray(checklist)) return checklist;
  return Object.entries(checklist || {})
    .map(([item, ok]) => `${item}: ${ok ? 'ok' : 'not ok'}`);
}

// MongoDB document -> public JSON. _id (ObjectId) becomes id (string).
function toApiReport(document) {
  return {
    id: document._id.toString(),
    equipmentId: document.equipmentId,
    notes: document.notes,
    checklist: toChecklist(document.checklist),
    damageFlag: document.damageFlag,
    createdAt: document.createdAt
  };
}

module.exports = toApiReport;