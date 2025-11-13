// routes/ventas.routes.js
const express = require('express');
const router = express.Router();

const authMiddleware = require('../middlewares/auth.middleware');
// Opción A: default export
const roleMiddleware = require('../middlewares/role.middleware');
// Opción B: named export
// const { roleMiddleware } = require('../middlewares/role.middleware');

// Aplica autenticación y roles antes de las rutas protegidas
router.use(authMiddleware, roleMiddleware(['admin']));

// ...tus endpoints
router.get('/', (req, res) => res.json({ ok: true }));

module.exports = router;
