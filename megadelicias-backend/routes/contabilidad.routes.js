// routes/contabilidad.routes.js
const express = require('express');
const router = express.Router();
const auth = require('../middlewares/auth.middleware');
const role = require('../middlewares/role.middleware');
const ctrl = require('../controllers/contabilidad.controller');

// Cuentas
router.get('/contabilidad/cuentas', auth, role(['admin']), ctrl.getCuentas);

// Libro Diario
router.get('/contabilidad/libro-diario', auth, role(['admin']), ctrl.getLibroDiario);
router.post('/contabilidad/asientos', auth, role(['admin']), ctrl.crearAsiento);

module.exports = router;
