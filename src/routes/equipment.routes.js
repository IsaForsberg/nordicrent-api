'use strict';

const express = require('express');
const parseId = require('../utils/parseId');
const asyncRoute = require('../middleware/asyncRoute');
const requireJsonBody = require('../utils/requireJsonBody');
const { validateEquipmentBody, validateEquipmentQuery } = require('../validators/equipmentValidator');

function createEquipmentRouter(service) {
    const router = express.Router();
    router.get('/', asyncRoute(async (req, res) => { 
        const filters = validateEquipmentQuery(req.query);
        const equipment = await service.list(filters);
        res.status(200).json(equipment);
     }));

     router.get('/:id', asyncRoute(async (req, res) => {
        const id = parseId(req.params.id);
        const equipment = await service.get(id);
        res.status(200).json(equipment);
    }));

    router.post('/', asyncRoute(async (req, res) => {
        requireJsonBody(req);
        const input = validateEquipmentBody(req.body);
        const created = await service.create(input);
        res.status(201).location(`/api/equipment/${created.id}`).json(created);
    }));

    router.put('/:id', asyncRoute(async (req, res) => {
        const id = parseId(req.params.id);
        requireJsonBody(req);
        const input = validateEquipmentBody(req.body);
        const updated = await service.update(id, input);
        res.status(200).json(updated);
    }));

    router.patch('/:id', asyncRoute(async (req, res) => {
        const id = parseId(req.params.id);
        requireJsonBody(req);
        const input = validateEquipmentBody(req.body, { partial: true });
        const updated = await service.update(id, input);
        res.status(200).json(updated);
    }));

    router.delete('/:id', asyncRoute(async (req, res) => {
        const id = parseId(req.params.id);
        await service.retire(id);
        res.status(204).end();
    }));

    return router;
}

module.exports = createEquipmentRouter;