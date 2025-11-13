const pool = require('../db/connection');

async function getCols(table) {
  const [rows] = await pool.query('SHOW COLUMNS FROM `' + table + '`');
  return rows.map(r => r.Field);
}

// GET /api/cocina
exports.listar = async (_req, res) => {
  try {
    const cols = await getCols('pedidos');

    const hasFechaHora = cols.includes('fecha_hora');
    const hasFecha     = cols.includes('fecha');
    const hasEstado    = cols.includes('estado');

    // Alias siempre como "fecha" para el frontend
    const selectFecha = hasFechaHora
      ? 'p.`fecha_hora` AS fecha'
      : (hasFecha ? 'p.`fecha` AS fecha' : 'p.id AS fecha');

    // Estados que muestran en pantalla (según tu flujo actual)
    // Si prefieres incluir ENVIADA, agrégala.
    const estadosEnPantalla = hasEstado
      ? "WHERE p.estado IN ('PENDIENTE','EN_PROCESO')"
      : '';

    const orderBy = hasFechaHora
      ? 'p.`fecha_hora`'
      : (hasFecha ? 'p.`fecha`' : 'p.id');

    const sql = `
      SELECT 
        p.id, 
        ${hasEstado ? 'p.estado' : "'' AS estado"}, 
        ${selectFecha},
        GROUP_CONCAT(CONCAT(pl.nombre, ' x', d.cantidad) SEPARATOR ', ') AS platos
      FROM pedidos p
      JOIN pedido_detalles d ON d.pedido_id = p.id
      JOIN platos pl ON pl.id = d.plato_id
      ${estadosEnPantalla}
      GROUP BY p.id
      ORDER BY ${orderBy} DESC
      LIMIT 100
    `;

    const [rows] = await pool.query(sql);
    res.json(rows);
  } catch (err) {
    console.error('cocina.listar error:', err);
    res.status(500).json({ message: 'Error al listar cocina', error: err.sqlMessage || err.message });
  }
};

// PUT /api/cocina/:id   { estado }
exports.cambiarEstado = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { estado } = req.body || {};
    if (!id || !estado) return res.status(400).json({ message: 'Falta id o estado' });

    // estados válidos según tu flujo
    const permitidos = new Set(['PENDIENTE','EN_PROCESO','LISTO','ENTREGADO','CANCELADO']);
    if (!permitidos.has(estado)) {
      return res.status(400).json({ message: 'Estado no permitido' });
    }

    const [result] = await pool.query('UPDATE pedidos SET estado=? WHERE id=?', [estado, id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Pedido no encontrado' });

    res.json({ message: 'Estado actualizado' });
  } catch (err) {
    console.error('cocina.cambiarEstado error:', err);
    res.status(500).json({ message: 'Error al cambiar estado', error: err.sqlMessage || err.message });
  }
};
