'use strict';

// Read-only lookups for categories and depots. Only SQL: no req/res, no status codes.
class LookupRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async findCategories() {
    const [rows] = await this.pool.execute(
      `SELECT category_id AS id, name FROM categories ORDER BY id`
    );
    return rows;
  }

  async findDepots() {
    const [rows] = await this.pool.execute(
      `SELECT depot_id AS id, CONCAT(name, ', ', city) AS name FROM depots ORDER BY id`
    );
    return rows;
  }
}

module.exports = LookupRepository;