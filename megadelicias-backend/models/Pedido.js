// models/Pedido.js
const pool = require('../db/connection');

const Pedido = {
  async crear({ mesa_id, mesero_id }) {
    const [result] = await pool.execute(
      'INSERT INTO pedidos (mesa_id, mesero_id) VALUES (?, ?)',
      [mesa_id, mesero_id]
    );
    return result.insertId;
  }
};

module.exports = Pedido;
