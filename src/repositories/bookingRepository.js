'use strict';

const ApiError = require('../utils/ApiError');

// All SQL and transactions for bookings. No req/res.
// The checks that need locked rows (customer, equipment, overlap, status change)
// run inside the transaction and throw ApiError, so ROLLBACK happens before the locks are released.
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

  // POST: booking + booking lines in one transaction (all or nothing). Returns the new id.
  async create({ customerId, startDate, endDate, equipmentIds }) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();

      // 1. The customer must exist and not be anonymized
      //    (the app user may only read customer_id and deleted_at).
      const [customers] = await connection.execute(
        'SELECT customer_id FROM customers WHERE customer_id = ? AND deleted_at IS NULL',
        [customerId]
      );
      if (customers.length === 0) {
        throw new ApiError(400, 'INVALID_CUSTOMER', `Unknown customer: ${customerId}`);
      }

      // 2. Lock the items' rows until COMMIT/ROLLBACK, so two bookings
      //    of the same item at the same moment cannot both pass step 3.
      const marks = equipmentIds.map(() => '?').join(', ');
      const [items] = await connection.execute(
        `SELECT equipment_id, status
         FROM equipment
         WHERE equipment_id IN (${marks}) AND status <> 'retired'
         ORDER BY equipment_id
         FOR UPDATE`,
        equipmentIds
      );

      const found = items.map((item) => item.equipment_id);
      const missing = equipmentIds.filter((id) => !found.includes(id));
      if (missing.length > 0) {
        throw new ApiError(400, 'INVALID_EQUIPMENT', `Unknown equipment: ${missing.join(', ')}`);
      }

      const inMaintenance = items
        .filter((item) => item.status === 'maintenance')
        .map((item) => item.equipment_id);
      if (inMaintenance.length > 0) {
        throw new ApiError(409, 'EQUIPMENT_UNAVAILABLE', `Equipment in maintenance: ${inMaintenance.join(', ')}`);
      }

      // 3. Overlap check (<= and >= give the buffer day), same rule as v1.
      //    FOR SHARE makes it a locking read: it reads the latest committed rows,
      //    not the snapshot from the start of the transaction (REPEATABLE READ).
      //    Without it, a booking committed while we waited for the lock was not seen.
      const [conflicts] = await connection.execute(
        `SELECT DISTINCT bl.equipment_id
         FROM booking_lines AS bl
         JOIN bookings AS b ON b.booking_id = bl.booking_id
         WHERE bl.equipment_id IN (${marks})
           AND b.status IN ('confirmed', 'active')
           AND b.start_date <= ?
           AND b.end_date >= ?
         FOR SHARE`,
        [...equipmentIds, endDate, startDate]
      );
      if (conflicts.length > 0) {
        const ids = conflicts.map((row) => row.equipment_id).join(', ');
        throw new ApiError(409, 'BOOKING_CONFLICT', `Equipment already booked on these dates: ${ids}`);
      }

      // 4. The booking. Status gets its default value 'confirmed'.
      const [result] = await connection.execute(
        'INSERT INTO bookings (customer_id, start_date, end_date) VALUES (?, ?, ?)',
        [customerId, startDate, endDate]
      );
      const bookingId = result.insertId;

      // 5. One line per item. The price is copied from equipment (snapshot), never from the client.
      for (const equipmentId of equipmentIds) {
        await connection.execute(
          `INSERT INTO booking_lines (booking_id, equipment_id, daily_price)
           SELECT ?, equipment_id, daily_price
           FROM equipment
           WHERE equipment_id = ?`,
          [bookingId, equipmentId]
        );
      }

      await connection.commit();
      return bookingId;
    } catch (error) {
      // Any error above (our own 400/409 or a MySQL error) undoes everything.
      await connection.rollback();
      throw error;
    } finally {
      // The connection goes back to the pool, success or not.
      connection.release();
    }
  }

  // PATCH status: the booking and its items change together (all or nothing).
  async changeStatus(id, newStatus, allowedFrom) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();

      // 1. Lock the booking row, so two status changes cannot run at the same time.
      const [bookings] = await connection.execute(
        'SELECT status FROM bookings WHERE booking_id = ? FOR UPDATE',
        [id]
      );
      if (bookings.length === 0) {
        throw new ApiError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
      }
      const currentStatus = bookings[0].status;
      if (!allowedFrom.includes(currentStatus)) {
        throw new ApiError(409, 'INVALID_STATUS_TRANSITION',
          `Cannot change status from ${currentStatus} to ${newStatus}`);
      }

      // 2. Picked up: every item must be in the depot, then they become rented.
      if (newStatus === 'active') {
        const [items] = await connection.execute(
          `SELECT e.equipment_id, e.status
           FROM equipment AS e
           JOIN booking_lines AS bl ON bl.equipment_id = e.equipment_id
           WHERE bl.booking_id = ?
           ORDER BY e.equipment_id
           FOR UPDATE OF e`,
          [id]
        );
        const notAvailable = items
          .filter((item) => item.status !== 'available')
          .map((item) => item.equipment_id);
        if (notAvailable.length > 0) {
          throw new ApiError(409, 'EQUIPMENT_UNAVAILABLE',
            `Equipment not available for pickup: ${notAvailable.join(', ')}`);
        }
        await connection.execute(
          `UPDATE equipment SET status = 'rented'
           WHERE equipment_id IN (SELECT equipment_id FROM booking_lines WHERE booking_id = ?)`,
          [id]
        );
      }

      // 3. Returned: the items are back in the depot.
      if (newStatus === 'returned') {
        await connection.execute(
          `UPDATE equipment SET status = 'available'
           WHERE status = 'rented'
             AND equipment_id IN (SELECT equipment_id FROM booking_lines WHERE booking_id = ?)`,
          [id]
        );
      }

      // 4. The booking itself.
      await connection.execute(
        'UPDATE bookings SET status = ? WHERE booking_id = ?',
        [newStatus, id]
      );

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
}

module.exports = BookingRepository;