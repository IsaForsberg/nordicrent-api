'use strict';

const toApiEquipment = require('../utils/toApiEquipment')
const ApiError = require('../utils/ApiError');

function toDbStatus(apiStatus) {
  return apiStatus === 'available' ? 'available' : 'maintenance';
}
class EquipmentService {
  constructor(repository) { 
    this.repository = repository; 
    }

    async list(filters) {
     const rows = await this.repository.findAll(filters);
     return rows.map(toApiEquipment);
    }

    async get(id) {
      const row = await this.repository.findById(id);
      if (!row) {
        throw new ApiError(404, 'EQUIPMENT_NOT_FOUND', 'Equipment not found');
      }
      return toApiEquipment(row);
    }

    // Names from the API → ids in the database. Unknown name → 400 (decision 3).
    async resolveIds(category, depot) {
      const categoryId = await this.repository.findCategoryIdByName(category);
      if (categoryId === null) {
        throw new ApiError(400, 'INVALID_CATEGORY', `Unknown category: ${category}`);
      }
      const depotId = await this.repository.findDepotIdByNameCity(depot);
      if (depotId === null) {
        throw new ApiError(400, 'INVALID_DEPOT', `Unknown depot: ${depot}`);
      }
      return { categoryId: categoryId, depotId: depotId };
    }

    async create(input) {
      const ids = await this.resolveIds(input.category, input.depot);

      const newId = await this.repository.create({
        name: input.name,
        categoryId: ids.categoryId,
        depotId: ids.depotId,
        dailyRate: input.dailyRate,
        status: toDbStatus(input.status)
      });

      return this.get(newId);
    }

    async update(id, input) {
      // 1. The item as it is now (404 if missing or retired).
      const row = await this.repository.findById(id);
      if (!row) {
        throw new ApiError(404, 'EQUIPMENT_NOT_FOUND', 'Equipment not found');
      }

      // 2. PATCH: fields that were not sent keep their current value.
      const name = input.name ?? row.model_name;
      const category = input.category ?? row.category_name;
      const depot = input.depot ?? row.depot_name_city;
      const dailyRate = input.dailyRate ?? Number(row.current_daily_price);

      // 3. Status rules (decision 1). Only a booking can end 'rented'.
      let status;
      if (input.status === undefined) {
        status = row.status;
      } else if (row.status === 'rented') {
        if (input.status === 'available') {
          throw new ApiError(409, 'EQUIPMENT_RENTED', 'The equipment is rented and cannot be set to available');
        }
        status = 'rented';
      } else {
        status = toDbStatus(input.status);
      }

      // 4. Names → ids, then save.
      const ids = await this.resolveIds(category, depot);
      const affectedRows = await this.repository.update(id, {
        name: name,
        categoryId: ids.categoryId,
        depotId: ids.depotId,
        dailyRate: dailyRate,
        status: status
      });
      if (affectedRows === 0) {
        throw new ApiError(404, 'EQUIPMENT_NOT_FOUND', 'Equipment not found');
      }

      return this.get(id);
    }

    // Soft delete: the row is kept for the booking history (decision 1).
    async retire(id) {
      const row = await this.repository.findById(id);
      if (!row) {
        throw new ApiError(404, 'EQUIPMENT_NOT_FOUND', 'Equipment not found');
      }
      if (row.status === 'rented') {
        throw new ApiError(409, 'EQUIPMENT_RENTED', 'The equipment is rented and cannot be retired');
      }

      const affectedRows = await this.repository.retire(id);
      if (affectedRows === 0) {
        throw new ApiError(409, 'EQUIPMENT_RENTED', 'The equipment is rented and cannot be retired');
      }
    }
}

module.exports = EquipmentService;