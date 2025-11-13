const pool = require('../db/connection');

const ESTADOS_VALIDOS = ['PENDIENTE', 'EN_PREPARACION', 'LISTO', 'ENTREGADO', 'CANCELADO'];

module.exports = {
  ESTADOS_VALIDOS,

  async listarPorEstado(estado = 'PENDIENTE') {
    const [rows] = await pool.query(
      `SELECT o.id, o.usuario_id, o.estado, o.fecha,
              u.nombre AS mesero
       FROM ordenes o
       LEFT JOIN usuarios u ON o.usuario_id = u.id
       WHERE o.estado = ?
       ORDER BY o.fecha ASC`,
      [estado]
    );
    return rows;
  },

  async obtenerDetalle(ordenId) {
    const [[orden]] = await pool.query(
      `SELECT o.id, o.usuario_id, o.estado, o.fecha,
              u.nombre AS mesero
       FROM ordenes o
       LEFT JOIN usuarios u ON o.usuario_id = u.id
       WHERE o.id = ?`,
      [ordenId]
    );
    if (!orden) return null;

    const [items] = await pool.query(
      `SELECT od.id, od.plato_id, od.cantidad,
              p.nombre, p.precio
       FROM orden_detalles od
       JOIN platos p ON p.id = od.plato_id
       WHERE od.orden_id = ?`,
      [ordenId]
    );

    return { ...orden, items };
  },

  async actualizarEstado(ordenId, nuevoEstado) {
    const [res] = await pool.query(
      `UPDATE ordenes SET estado = ? WHERE id = ?`,
      [nuevoEstado, ordenId]
    );
    return res.affectedRows > 0;
  }
};
