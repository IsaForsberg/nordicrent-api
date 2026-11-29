'use strict';

const express = require('express');
const parseId = require('../utils/parseId');
const asyncRoute = require('../middleware/asyncRoute');
const requireJsonBody = require('../utils/requireJsonBody');
const validateEquipmentBody = require('../validators/equipmentValidator');

function createEquipmentRouter(service) {
    const router = express.Router();
    router.get('/', asyncRoute(async (req, res) => { 
        const equipment = await service.list();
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
    
    return router;
}

module.exports = createEquipmentRouter;