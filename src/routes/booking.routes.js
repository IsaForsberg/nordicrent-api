'use strict';

const express = require('express');
const parseId = require('../utils/parseId');
const asyncRoute = require('../middleware/asyncRoute');

// HTTP for bookings: reads req, sends res. The rules live in BookingService.
function createBookingRouter(service) {
  const router = express.Router();

  router.get('/', asyncRoute(async (req, res) => {
    const bookings = await service.list();
    res.status(200).json(bookings);
  }));
  
  router.get('/:id', asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const booking = await service.get(id);
    res.status(200).json(booking);
  }));

  return router;
}

module.exports = createBookingRouter;