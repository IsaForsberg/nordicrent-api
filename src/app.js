'use strict';

const express = require('express');
const pool = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorHandler')
const EquipmentRepository = require('./repositories/equipmentRepository');
const { reportsCollection } = require('./config/mongo');
const { positiveId, validReport } = require('./validation');
const EquipmentService = require('./services/equipmentService');
const createEquipmentRouter = require('./routes/equipment.routes');
const LookupRepository = require('./repositories/lookupRepository')
const { createCategoryRouter, createDepotRouter } = require('./routes/lookup.routes')
const BookingRepository = require('./repositories/bookingRepository');
const BookingService = require('./services/bookingService');
const createBookingRouter = require('./routes/booking.routes');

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



// POST /api/reports: saves a condition report in MongoDB after checking the item in MySQL.
app.post('/api/reports', async (req, res) => {
  if (!validReport(req.body)) {
    return res.status(400).json({ error: 'Valid equipmentId, notes, checklist and damageFlag is required' });
  }
  try {
    // No FK between MongoDB and MySQL, so the backend checks that the equipment exists.
     const row = await equipmentRepository.findById(Number(req.body.equipmentId));
    if (!row) return res.status(404).json({ error: 'Equipment not found or is retired' });

    const document = {
      equipmentId: Number(req.body.equipmentId),
      notes: req.body.notes.trim(),
      checklist: req.body.checklist,
      damageFlag: req.body.damageFlag,
      createdAt: new Date()
    };
    const result = await reportsCollection().insertOne(document);
    return res.status(201).json({ report_id: result.insertedId.toString() });
  } catch (error) {
    console.error('POST /api/reports failed:', error.message);
    return res.status(500).json({ error: 'Could not save report' });
  }
});

// GET /api/reports/equipment/:id: the item's condition reports, newest first.
app.get('/api/reports/equipment/:id', async (req, res) => {
  if (!positiveId(req.params.id)) {
    return res.status(400).json({ error: 'Valid equipment ID required' });
  }
  try {
    // req.params is always a string; equipmentId is stored as a number. No reports = 200 [].
    const reports = await reportsCollection()
      .find({ equipmentId: Number(req.params.id) })
      .sort({ createdAt: -1 })
      .toArray();
    return res.json(reports);
  } catch (error) {
    console.error('GET /api/reports/equipment/:id failed:', error.message);
    return res.status(500).json({ error: 'Could not fetch reports' });
  }
});

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = createApp;