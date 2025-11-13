// controllers/inventario.controller.js
const inv = require('../models/inventario.model');

// GET /api/inventario/items
exports.items = async (_req, res) => {
  try {
    const rows = await inv.getItems();
    res.json(rows);
  } catch (e) {
    console.error('inventario.items:', e);
    res.status(500).json({ message: 'Error al listar items', error: e.sqlMessage || e.message });
  }
};

// GET /api/inventario/movimientos
exports.movimientos = async (_req, res) => {
  try {
    const rows = await inv.getMovimientos();
    res.json(rows);
  } catch (e) {
    console.error('inventario.movimientos:', e);
    res.status(500).json({ message: 'Error al listar movimientos', error: e.sqlMessage || e.message });
  }
};

// POST /api/inventario/ajuste
exports.ajuste = async (req, res) => {
  try {
    const { item_id, tipo, cantidad, costo_unitario, motivo } = req.body || {};
    const parsedCantidad = parseInt(cantidad, 10);
    const parsedCosto = costo_unitario != null ? parseFloat(costo_unitario) : null;

    if (!item_id || !tipo || !parsedCantidad || parsedCantidad <= 0) {
      return res.status(400).json({ message: 'Datos de movimiento inválidos' });
    }
    if (tipo === 'ENTRADA' && !(parsedCosto > 0)) {
      return res.status(400).json({ message: 'Costo unitario inválido en ENTRADA' });
    }

    const r = await inv.registrarMovimiento({
      item_id: Number(item_id),
      tipo,
      cantidad: parsedCantidad,
      costo_unitario: parsedCosto,
      motivo: motivo || null
    });

    res.status(201).json({ message: 'Movimiento registrado', ...r });
  } catch (e) {
    console.error('inventario.ajuste:', e);
    res.status(500).json({ message: 'No se pudo registrar el movimiento', error: e.sqlMessage || e.message });
  }
};

// POST /api/inventario/seed
exports.seed = async (_req, res) => {
  try {
    const r = await inv.seedIfEmpty();
    res.json({ message: r.seeded ? 'Inventario inicial cargado' : 'Inventario ya tenía datos', count: r.count });
  } catch (e) {
    console.error('inventario.seed:', e);
    res.status(500).json({ message: 'Error al sembrar inventario', error: e.sqlMessage || e.message });
  }
};
