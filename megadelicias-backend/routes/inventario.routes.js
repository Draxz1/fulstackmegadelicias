// routes/inventario.routes.js
const express = require('express');
const router = express.Router();

const auth = require('../middlewares/auth.middleware');
const role = require('../middlewares/role.middleware');
const c = require('../controllers/inventario.controller');

// ¡Importante!: No dejes comas donde comentas middlewares.
// Siempre deben ser funciones reales, sin "huecos" undefined.

// Listado de items
router.get('/items', auth, c.items);

// Listado de movimientos
router.get('/movimientos', auth, c.movimientos);

// Registrar movimiento (entrada/salida)
router.post('/ajuste', auth, c.ajuste);

// Seed de inventario (solo admin)
router.post('/seed', auth, role(['admin']), c.seed);

module.exports = router;
