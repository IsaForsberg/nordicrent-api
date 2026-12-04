'use strict';

// Turns database rows into the API format from the contract.
// One booking line = one physical item, so quantity is always 1.
function toApiBooking({ booking, lines }) {
  return {
    id: booking.booking_id,
    customerId: booking.customer_id,
    startDate: booking.start_date,
    endDate: booking.end_date,
    status: booking.status,
    items: lines.map((line) => ({
      equipmentId: line.equipment_id,
      quantity: 1
    }))
  };
}

module.exports = toApiBooking;