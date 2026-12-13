'use strict';

const express = require('express');
const path = require('node:path');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');
const pool = require('./config/db');
const { reportsCollection } = require('./config/mongo');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const EquipmentRepository = require('./repositories/equipmentRepository');
const EquipmentService = require('./services/equipmentService');
const createEquipmentRouter = require('./routes/equipment.routes');
const LookupRepository = require('./repositories/lookupRepository');
const { createCategoryRouter, createDepotRouter } = require('./routes/lookup.routes');
const BookingRepository = require('./repositories/bookingRepository');
const BookingService = require('./services/bookingService');
const createBookingRouter = require('./routes/booking.routes');
const ReportRepository = require('./repositories/reportRepository');
const ReportService = require('./services/reportService');
const createReportRouter = require('./routes/report.routes');

function createApp() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  // GET /api/health: shows that the API is running.
  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

  const equipmentRepository = new EquipmentRepository(pool);
  const equipmentService = new EquipmentService(equipmentRepository);
  app.use('/api/equipment', createEquipmentRouter(equipmentService));

  const lookupRepository = new LookupRepository(pool);
  app.use('/api/categories', createCategoryRouter(lookupRepository));
  app.use('/api/depots', createDepotRouter(lookupRepository));

  const bookingRepository = new BookingRepository(pool);
  const bookingService = new BookingService(bookingRepository);
  app.use('/api/bookings', createBookingRouter(bookingService));

  const reportRepository = new ReportRepository(reportsCollection);
  const reportService = new ReportService(reportRepository, equipmentRepository);
  app.use('/api/reports', createReportRouter(reportService));

  // The ready-made frontend (public/) from the same origin as the API.
  // app.js lives in src/, so public/ is one folder up.
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // API documentation: Swagger UI reads docs/openapi.yaml (one folder up from src/).
  const openapi = YAML.load(path.join(__dirname, '..', 'docs', 'openapi.yaml'));
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi));

  // Last: unknown routes → 404, then every error → one JSON format.
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
