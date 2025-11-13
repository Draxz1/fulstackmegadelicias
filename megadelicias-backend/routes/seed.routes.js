// routes/seed.routes.js
const express = require('express');
const router = express.Router();

const { seedMenu } = require('../controllers/seed.controller');
const inventarioCtrl = require('../controllers/inventario.controller');

// Middlewares
const auth = require('../middlewares/auth.middleware');
const role = require('../middlewares/role.middleware');

// Sembrar menú (solo admin)
router.post('/seed-menu', auth, role(['admin']), seedMenu);

// Sembrar inventario base (solo admin)
// OJO: en el controller la función se llama "seed"
router.post('/seed-inventario', auth, role(['admin']), inventarioCtrl.seed);

module.exports = router;
