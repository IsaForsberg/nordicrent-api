'use strict';

function toApiEquipment(row) {
  return {
    id: row.equipment_id,
    name: row.model_name,
    category: row.category_name,
    depot: row.depot_name_city,
    dailyRate: Number(row.current_daily_price),
    status: row.status === 'available' ? 'available' : 'unavailable'
  };
}

module.exports = toApiEquipment;