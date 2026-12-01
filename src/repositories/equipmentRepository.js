'use strict';

// All SQL for equipment. Only talks to the database: no req/res, no status codes.
// Errors are not caught here, they go to the route's catch.
class EquipmentRepository {
  // The pool (ready-made MySQL connections) is passed in, so the whole app shares one.
  constructor(pool) {
    this.pool = pool;
  }

  async findAll(filters = {}) {
    const where = ["e.status <> 'retired'"];
    const params = [];

    if (filters.status !== undefined) {                              
      where.push({
        available: "e.status = 'available'",
        unavailable: "e.status IN ('rented', 'maintenance')",
      }[filters.status]);
    }

    if (filters.category !== undefined) {                            
      where.push('c.name = ?');
      params.push(filters.category);
    }

    if (filters.depot !== undefined) {  
      where.push("CONCAT(d.name, ', ', d.city) = ?");                             
      params.push(filters.depot);
    }

    const orderBy = {                                             
      default: 'd.city ASC, e.daily_price ASC, e.equipment_id ASC',
      name: 'e.model_name ASC, e.equipment_id ASC',
      dailyRate: 'e.daily_price ASC, e.equipment_id ASC',
      '-dailyRate': 'e.daily_price DESC, e.equipment_id DESC',
    }[filters.sort || 'default'];

    const [rows] = await this.pool.execute(
      `SELECT e.equipment_id, e.model_name, CONCAT(d.name, ', ', d.city) AS depot_name_city, e.status, e.daily_price AS current_daily_price, c.name AS category_name
       FROM equipment AS e
       JOIN depots AS d ON d.depot_id = e.depot_id
       JOIN categories AS c ON c.category_id = e.category_id
       WHERE ${where.join(' AND ')}
       ORDER BY ${orderBy};`,
       params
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

  // Returns affectedRows: 0 = the item is missing or retired → the service answers 404.
  async update(id, data) {
    const [result] = await this.pool.execute(
      `UPDATE equipment
       SET category_id = ?, depot_id = ?, model_name = ?, daily_price = ?, status = ?
       WHERE equipment_id = ? AND status <> 'retired'`,
      [data.categoryId, data.depotId, data.name, data.dailyRate, data.status, id]
    );
    return result.affectedRows;
  }

  // Soft delete: the row is kept for the booking history (FK RESTRICT, no DELETE privilege).
  async retire(id) {
    const [result] = await this.pool.execute(
      `UPDATE equipment
       SET status='retired'
       WHERE equipment_id=? AND status<>'retired' AND status<>'rented'`,
      [id]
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
