'use strict';

// MongoDB calls for condition reports. No req/res, no status codes.
class ReportRepository {
  // getCollection is the function reportsCollection from config/mongo.js.
  // createApp() runs before connectMongo(), so we call it per request, not here.
  constructor(getCollection) {
    this.getCollection = getCollection;
  }

  async create(report) {
    const document = { ...report, createdAt: new Date() };
    const result = await this.getCollection().insertOne(document);
    return { _id: result.insertedId, ...document };
  }

  async findByEquipmentId(equipmentId) {
    return this.getCollection()
      .find({ equipmentId })
      .sort({ createdAt: -1 })
      .toArray();
  }
}

module.exports = ReportRepository;