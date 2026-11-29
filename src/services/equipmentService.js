'use strict';

const toApiEquipment = require('../utils/toApiEquipment')
const ApiError = require('../utils/ApiError');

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
}

module.exports = EquipmentService;