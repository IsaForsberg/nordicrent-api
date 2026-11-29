'use strict';

// All SQL for equipment. Only talks to the database: no req/res, no status codes.
// Errors are not caught here, they go to the route's catch.
class EquipmentRepository {
  // The pool (ready-made MySQL connections) is passed in, so the whole app shares one.
  constructor(pool) {
    this.pool = pool;
  }

  async findAll() {
    const [rows] = await this.pool.execute(
      `SELECT e.equipment_id, e.model_name, CONCAT(d.name, ', ', d.city) AS depot_name_city, e.status, e.daily_price AS current_daily_price, c.name AS category_name
       FROM equipment AS e
       JOIN depots AS d ON d.depot_id = e.depot_id
       JOIN categories AS c ON c.category_id = e.category_id
       WHERE e.status <> 'retired'
       ORDER BY d.city, current_daily_price;`
    );
    return rows;
  }

  async create(data) {
    const [result] = await this.pool.execute(
      `INSERT INTO equipment (category_id, depot_id, model_name, daily_price, purchase_date, status)
       VALUES (?, ?, ?, ?, CURRENT_DATE, ?)`,
      [data.categoryId, data.depotId, data.name, data.dailyRate, data.status]
    );
    return result.insertId;
  }

  // update and retire return affectedRows: 0 = no matching row → the route answers 404.
  async update(id, data) {
    const [result] = await this.pool.execute(
      `UPDATE equipment
       SET category_id=?, depot_id=?, model_name=?, daily_price=?, purchase_date=?
       WHERE equipment_id=? AND status <> 'retired'`,
      [Number(data.category_id), Number(data.depot_id), data.model_name.trim(), data.daily_price, data.purchase_date, Number(id)]
    );
    return result.affectedRows;
  }

  // Soft delete: the row is kept for the booking history (FK RESTRICT, no DELETE privilege).
  async retire(id) {
    const [result] = await this.pool.execute(
      `UPDATE equipment
       SET status='retired'
       WHERE equipment_id=? AND status<>'retired' AND status<>'rented'`,
      [Number(id)]
    );
    return result.affectedRows;
  }

  async findById(id) {
    const [rows] = await this.pool.execute(
      `SELECT e.equipment_id, e.model_name, CONCAT(d.name, ', ', d.city) AS depot_name_city, e.status, e.daily_price AS current_daily_price, c.name AS category_name
       FROM equipment AS e
       JOIN depots AS d ON d.depot_id = e.depot_id
       JOIN categories AS c ON c.category_id = e.category_id
       WHERE e.equipment_id = ? AND e.status <> 'retired'`,
      [id]
    );
    return rows[0] || null;
  }

  async findCategoryIdByName(name) {
    const [rows] = await this.pool.execute(
      'SELECT category_id FROM categories WHERE name = ?',
      [name]
    );
    return rows[0] ? rows[0].category_id : null;
  }

  async findDepotIdByNameCity(nameCity) {
    const [rows] = await this.pool.execute(
      `SELECT depot_id FROM depots WHERE CONCAT(name, ', ', city) = ?`,
      [nameCity]
    );
    return rows[0] ? rows[0].depot_id : null;
  }
}

module.exports = EquipmentRepository;
