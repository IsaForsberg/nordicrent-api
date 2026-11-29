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

    async list() {
     const rows = await this.repository.findAll();
     return rows.map(toApiEquipment);
    }

    async get(id) {
      const row = await this.repository.findById(id);
      if (!row) {
        throw new ApiError(404, 'EQUIPMENT_NOT_FOUND', 'Equipment not found');
      }
      return toApiEquipment(row);
    }

    async create(input) {
      const categoryId = await this.repository.findCategoryIdByName(input.category);
      if (categoryId === null) {
        throw new ApiError(400, 'INVALID_CATEGORY', `Unknown category: ${input.category}`);
      }

      const depotId = await this.repository.findDepotIdByNameCity(input.depot);
      if (depotId === null) {
        throw new ApiError(400, 'INVALID_DEPOT', `Unknown depot: ${input.depot}`);
      }

      const newId = await this.repository.create({
        name: input.name,
        categoryId: categoryId,
        depotId: depotId,
        dailyRate: input.dailyRate,
        status: toDbStatus(input.status)
      });

      return this.get(newId);
    }
}

module.exports = EquipmentService;