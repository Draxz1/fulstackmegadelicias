// routes/caja.routes.js
const express = require('express');
const router = express.Router();

const auth = require('../middlewares/auth.middleware');
const role = require('../middlewares/role.middleware');
const caja = require('../controllers/caja.controller');

// Movimientos y Ventas
router.get('/movimientos', auth, caja.listarMovimientos);
router.post('/venta', auth, caja.crearVenta);

// Cierre de Caja
router.get('/cierre/preview', auth, role(['admin', 'cajero']), caja.previewCierre);
router.post('/cierre',        auth, role(['admin', 'cajero']), caja.crearCierre);
router.get('/cierres',        auth, role(['admin']),           caja.listarCierres);

module.exports = router;
