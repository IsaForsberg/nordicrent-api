'use strict';

const express = require('express');
const asyncRoute = require('../middleware/asyncRoute');

function createCategoryRouter(lookup) {
  const router = express.Router();

  // GET /api/categories: return all categories as a JSON array.
  router.get('/', asyncRoute(async (_req, res) => {
    res.status(200).json(await lookup.findCategories());
  }));

  return router;
}

function createDepotRouter(lookup) {
  const router = express.Router();

  // GET /api/depots: return all depots as a JSON array.
  router.get('/', asyncRoute(async (_req, res) => {
    res.status(200).json(await lookup.findDepots());
  }));

  return router;
}

module.exports = { createCategoryRouter, createDepotRouter };