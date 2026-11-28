'use strict';

const toApiEquipment = require('../utils/toApiEquipment')

class EquipmentService {
  constructor(repository) { 
    this.repository = repository; 
    }

    async list() {
     const rows = await this.repository.findAll();
     return rows.map(toApiEquipment);
    }

}

module.exports = EquipmentService;