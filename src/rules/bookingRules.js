'use strict';

const ApiError = require('../utils/ApiError');

// Pure rules for bookings: no SQL, only data in and an error if the rule is broken.
// BookingRepository calls them inside its transaction, while the rows are locked.

function getIds(items) {
  return items.map((item) => item.equipment_id);
}

// Every requested item must exist and not be in maintenance.
function checkCanBeBooked(equipmentIds, items) {
  const found = getIds(items);
  const missing = equipmentIds.filter((id) => !found.includes(id));
  if (missing.length > 0) {
    throw new ApiError(400, 'INVALID_EQUIPMENT', `Unknown equipment: ${missing.join(', ')}`);
  }

  const inMaintenance = getIds(items.filter((item) => item.status === 'maintenance'));
  if (inMaintenance.length > 0) {
    throw new ApiError(409, 'EQUIPMENT_UNAVAILABLE', `Equipment in maintenance: ${inMaintenance.join(', ')}`);
  }
}

// No other booking may use the items on these dates.
function checkNoConflicts(conflicts) {
  if (conflicts.length > 0) {
    throw new ApiError(409, 'BOOKING_CONFLICT',
      `Equipment already booked on these dates: ${getIds(conflicts).join(', ')}`);
  }
}

// The booking must have a status that may change to the new one.
function checkStatusChange(currentStatus, newStatus, allowedFrom) {
  if (!allowedFrom.includes(currentStatus)) {
    throw new ApiError(409, 'INVALID_STATUS_TRANSITION',
      `Cannot change status from ${currentStatus} to ${newStatus}`);
  }
}

// Every item must be in the depot when the booking starts.
function checkCanBePickedUp(items) {
  const notAvailable = getIds(items.filter((item) => item.status !== 'available'));
  if (notAvailable.length > 0) {
    throw new ApiError(409, 'EQUIPMENT_UNAVAILABLE',
      `Equipment not available for pickup: ${notAvailable.join(', ')}`);
  }
}

module.exports = { checkCanBeBooked, checkNoConflicts, checkStatusChange, checkCanBePickedUp };