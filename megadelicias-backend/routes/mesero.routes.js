// routes/mesero.routes.js
const express = require('express');
const router = express.Router();

const auth = require('../middlewares/auth.middleware');
// Si usas role middleware, puedes añadirlo, pero no es necesario para probar
const Mesero = require('../controllers/mesero.controller');

router.get('/platos',   auth, Mesero.obtenerPlatos);
router.post('/ordenes', auth, Mesero.crearOrden);
router.get('/ordenes',  auth, Mesero.listarOrdenes);

module.exports = router;
