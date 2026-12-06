'use strict';

const ApiError = require('../utils/ApiError');
const toApiReport = require('../utils/toApiReport');

// Rules for condition reports. Gets BOTH repositories from app.js (dependency injection):
// reports live in MongoDB, equipment in MySQL, and there is no foreign key between them.
class ReportService {
  constructor(reportRepository, equipmentRepository) {
    this.reportRepository = reportRepository;
    this.equipmentRepository = equipmentRepository;
  }

  // POST: the item must exist in MySQL (and not be retired) before we save in MongoDB.
  async create(input) {
    const equipment = await this.equipmentRepository.findById(input.equipmentId);
    if (!equipment) {
      throw new ApiError(404, 'EQUIPMENT_NOT_FOUND', 'Equipment not found or is retired');
    }
    const document = await this.reportRepository.create(input);
    return toApiReport(document);
  }

  // GET: no MySQL check, so reports for retired items can still be read (history).
  // No reports = [].
  async listForEquipment(equipmentId) {
    const documents = await this.reportRepository.findByEquipmentId(equipmentId);
    return documents.map(toApiReport);
  }
}

module.exports = ReportService;