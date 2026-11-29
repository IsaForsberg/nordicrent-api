'use strict';

const express = require('express');
const parseId = require('../utils/parseId');
const asyncRoute = require('../middleware/asyncRoute');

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
    return router;
}

module.exports = createEquipmentRouter;