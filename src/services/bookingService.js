'use strict';

const toApiBooking = require('../utils/toApiBooking');
const ApiError = require('../utils/ApiError');

// Rules for bookings. Gets the repository from app.js (dependency injection).
class BookingService {
  constructor(repository) {
    this.repository = repository;
  }

  async list() {
    const results = await this.repository.findAll();
    return results.map(toApiBooking);
  }
  
  async get(id) {
    const result = await this.repository.findById(id);
    if (!result) {
      throw new ApiError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
    }
    return toApiBooking(result);
  }

  async create(input) {
    const newId = await this.repository.create(input);
    return this.get(newId);
  }
}

module.exports = BookingService;