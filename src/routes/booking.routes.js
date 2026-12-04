'use strict';

const express = require('express');
const parseId = require('../utils/parseId');
const asyncRoute = require('../middleware/asyncRoute');
const requireJsonBody = require('../utils/requireJsonBody');
const { validateBookingBody } = require('../validators/bookingValidator');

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

  router.post('/', asyncRoute(async (req, res) => {
    requireJsonBody(req);
    const input = validateBookingBody(req.body);
    const created = await service.create(input);
    res.status(201).location(`/api/bookings/${created.id}`).json(created);
  }));

  return router;
}

module.exports = createBookingRouter;