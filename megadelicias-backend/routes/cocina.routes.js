// routes/cocina.routes.js
const express = require('express');
const router = express.Router();

const auth = require('../middlewares/auth.middleware');
// IMPORTANTE: este módulo exporta una función por default
// que se usa como roleMiddleware(['rol1','rol2'])
const roleMiddleware = require('../middlewares/role.middleware');

const cocina = require('../controllers/cocina.controller');

// Listar órdenes para cocina (PENDIENTE y EN_PREPARACION)
router.get('/', auth, roleMiddleware(['admin', 'cocinero']), cocina.listar);

// Cambiar estado de una orden (usa :id)
router.put('/:id', auth, roleMiddleware(['admin', 'cocinero']), cocina.cambiarEstado);

module.exports = router;
