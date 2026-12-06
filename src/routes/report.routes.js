'use strict';

const express = require('express');
const parseId = require('../utils/parseId');
const asyncRoute = require('../middleware/asyncRoute');
const requireJsonBody = require('../utils/requireJsonBody');
const { validateReportBody } = require('../validators/reportValidator');

// HTTP for condition reports. The MySQL check lives in ReportService.
function createReportRouter(service) {
  const router = express.Router();

  router.post('/', asyncRoute(async (req, res) => {
    requireJsonBody(req);
    const input = validateReportBody(req.body);
    const report = await service.create(input);
    res.status(201).json(report);
  }));

  router.get('/equipment/:id', asyncRoute(async (req, res) => {
    const equipmentId = parseId(req.params.id);
    const reports = await service.listForEquipment(equipmentId);
    res.status(200).json(reports);
  }));

  return router;
}

module.exports = createReportRouter;