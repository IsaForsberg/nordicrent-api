'use strict';

// All SQL for bookings. Only talks to the database: no req/res, no status codes.
class BookingRepository {
  constructor(pool) {
    this.pool = pool;
  }


  async findAll() {
    const [bookingRows] = await this.pool.execute(
      `SELECT booking_id, customer_id,
              DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
              DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
              status
       FROM bookings
       ORDER BY booking_id`
    );

    const [lineRows] = await this.pool.execute(
      `SELECT booking_id, equipment_id
       FROM booking_lines
       ORDER BY booking_id, equipment_id`
    );

    return bookingRows.map((booking) => ({
      booking,
      lines: lineRows.filter((line) => line.booking_id === booking.booking_id)
    }));
  }
  
  // One booking with its lines, or null if it does not exist.
  async findById(id) {
    const [bookingRows] = await this.pool.execute(
      `SELECT booking_id, customer_id,
              DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
              DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
              status
       FROM bookings
       WHERE booking_id = ?`,
      [id]
    );

    const booking = bookingRows[0];
    if (!booking) {
      return null;
    }

    const [lineRows] = await this.pool.execute(
      `SELECT equipment_id
       FROM booking_lines
       WHERE booking_id = ?
       ORDER BY equipment_id`,
      [id]
    );

    return { booking, lines: lineRows };
  }
}

module.exports = BookingRepository;