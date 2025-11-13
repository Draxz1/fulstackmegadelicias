// models/MovimientoCaja.js
const pool = require('../db/connection');

const MovimientoCaja = {
  registrar: async ({ tipo, monto, metodo_pago, descripcion, usuario_id }) => {
    await pool.query(
      'INSERT INTO movimiento_caja (tipo, monto, metodo_pago, descripcion, usuario_id) VALUES (?, ?, ?, ?, ?)',
      [tipo, monto, metodo_pago || null, descripcion || null, usuario_id || null]
    );
  },

  obtenerTodos: async () => {
    const [rows] = await pool.query('SELECT * FROM movimiento_caja ORDER BY fecha DESC');
    return rows;
  }
};

module.exports = MovimientoCaja;
