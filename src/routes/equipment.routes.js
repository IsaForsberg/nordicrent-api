'use strict';

const express = require('express');
const asyncRoute = require('../middleware/asyncRoute');

function createEquipmentRouter(service) {
    const router = express.Router();
    router.get('/', asyncRoute(async (req, res) => { 
        const equipment = await service.list();
        res.status(200).json(equipment);
     }));
    return router;
}

module.exports = createEquipmentRouter;