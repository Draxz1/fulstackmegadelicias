// controllers/orden.controller.js
const pool = require('../db/connection');

exports.crearOrden = async (req, res) => {
  const { usuario_id } = req.body; // o req.user.id si usas JWT
  if (!usuario_id) return res.status(400).json({ message: 'usuario_id es requerido' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [result] = await conn.query(
      'INSERT INTO ordenes (usuario_id, estado) VALUES (?, "PENDIENTE")',
      [usuario_id]
    );

    await conn.commit();
    res.status(201).json({ id: result.insertId, estado: 'PENDIENTE' });
  } catch (err) {
    await conn.rollback();
    console.error('Error crearOrden:', err);
    res.status(500).json({ message: 'Error al crear la orden' });
  } finally {
    conn.release();
  }
};

exports.listar = async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM ordenes ORDER BY fecha ASC');
    res.json(rows);
  } catch (err) {
    console.error('Error listar ordenes:', err);
    res.status(500).json({ message: 'Error al listar órdenes' });
  }
};
