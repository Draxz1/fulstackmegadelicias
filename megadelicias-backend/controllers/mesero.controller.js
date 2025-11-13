// controllers/mesero.controller.js
const pool = require('../db/connection');

// Devuelve metadata de columnas: { [name]: { isNullable: 'YES'|'NO', dataType: 'int'|'varchar'|... } }
async function getColsInfo(conn, table) {
  const [rows] = await conn.query(`
    SELECT COLUMN_NAME AS name, IS_NULLABLE AS isNullable, DATA_TYPE AS dataType, COLUMN_DEFAULT AS colDefault
    FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = ?
  `, [table]);
  const m = {};
  rows.forEach(r => { m[r.name] = { isNullable: r.isNullable, dataType: r.dataType, colDefault: r.colDefault }; });
  return m;
}

// GET /api/mesero/platos
exports.obtenerPlatos = async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, nombre, precio, categoria FROM platos ORDER BY nombre');
    res.json(rows);
  } catch (e) {
    console.error('obtenerPlatos:', e);
    res.status(500).json({ message: 'Error al obtener platos', error: e.sqlMessage || e.message });
  }
};

// POST /api/mesero/ordenes  {detalles:[{plato_id, cantidad, notas?}], mesa?}
exports.crearOrden = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { detalles = [], mesa = null } = req.body || {};
    const userId = req.user?.id || null;

    if (!Array.isArray(detalles) || detalles.length === 0) {
      return res.status(400).json({ message: 'Debe incluir al menos un detalle' });
    }

    const pInfo = await getColsInfo(conn, 'pedidos');
    const dInfo = await getColsInfo(conn, 'pedido_detalles');

    // Preparar valores del master (pedidos)
    const insertCols = [];
    const placeholders = [];
    const params = [];

    if (pInfo['usuario_id']) { insertCols.push('usuario_id'); placeholders.push('?'); params.push(userId); }

    // Manejo robusto de MESA:
    if (pInfo['mesa']) {
      let mesaValue = mesa;
      // Si no enviaste mesa y la columna NO permite NULL y no tiene default, ponemos un fallback
      const col = pInfo['mesa'];
      const isNotNull = col.isNullable === 'NO';
      const hasDefault = col.colDefault !== null;

      if ((mesaValue === null || mesaValue === undefined) && isNotNull && !hasDefault) {
        const t = (col.dataType || '').toLowerCase();
        mesaValue = (['int','bigint','tinyint','smallint','mediumint','decimal','float','double'].includes(t)) ? 0 : '';
      }
      insertCols.push('mesa'); placeholders.push('?'); params.push(mesaValue ?? null);
    }

    if (pInfo['estado']) { insertCols.push('estado'); placeholders.push('?'); params.push('PENDIENTE'); } // valor válido en tu ENUM/VARCHAR

    await conn.beginTransaction();

    // Inserción en pedidos
    let pedidoId;
    if (insertCols.length === 0) {
      const [ins] = await conn.query('INSERT INTO `pedidos` () VALUES ()');
      pedidoId = ins.insertId;
    } else {
      const [ins] = await conn.query(
        `INSERT INTO \`pedidos\` (${insertCols.map(c => `\`${c}\``).join(',')}) VALUES (${placeholders.join(',')})`,
        params
      );
      pedidoId = ins.insertId;
    }

    // Insertar detalles
    for (const d of detalles) {
      const plato_id = Number(d.plato_id);
      const cantidad = Number(d.cantidad);
      const notas = d.notas || null;
      if (!plato_id || !cantidad) {
        await conn.rollback();
        return res.status(400).json({ message: 'Cada detalle requiere plato_id y cantidad > 0' });
      }

      const cols = [];
      const vals = [];
      const prms = [];

      if (dInfo['pedido_id']) { cols.push('pedido_id'); vals.push('?'); prms.push(pedidoId); }
      if (dInfo['plato_id'])  { cols.push('plato_id');  vals.push('?'); prms.push(plato_id); }
      if (dInfo['cantidad'])  { cols.push('cantidad');  vals.push('?'); prms.push(cantidad); }
      if (dInfo['notas'])     { cols.push('notas');     vals.push('?'); prms.push(notas); }

      if (cols.length === 0) {
        await conn.rollback();
        return res.status(500).json({ message: 'pedido_detalles no tiene columnas esperadas' });
      }

      await conn.query(
        `INSERT INTO \`pedido_detalles\` (${cols.map(c => `\`${c}\``).join(',')}) VALUES (${vals.join(',')})`,
        prms
      );
    }

    await conn.commit();
    res.status(201).json({ message: 'Orden enviada a cocina', pedido_id: pedidoId });
  } catch (e) {
    try { await conn.rollback(); } catch {}
    console.error('crearOrden:', e);
    res.status(500).json({ message: 'Error al crear la orden', error: e.sqlMessage || e.message });
  } finally {
    try { conn.release(); } catch {}
  }
};

// GET /api/mesero/ordenes
exports.listarOrdenes = async (req, res) => {
  try {
    const userId = req.user?.id || null;
    const isAdmin = req.user?.rol === 'admin';

    const [rowsCols] = await pool.query('SHOW COLUMNS FROM `pedidos`');
    const cols = rowsCols.map(r => r.Field);
    const hasUsuario   = cols.includes('usuario_id');
    const hasFH        = cols.includes('fecha_hora');
    const hasFecha     = cols.includes('fecha');
    const hasEstado    = cols.includes('estado');

    const selectEstado = hasEstado ? 'p.`estado` AS estado,' : `'' AS estado,`;
    const selectFecha  = hasFH ? 'p.`fecha_hora` AS fecha,' : (hasFecha ? 'p.`fecha` AS fecha,' : 'p.id AS fecha,');

    let where = '';
    let params = [];
    if (!isAdmin && hasUsuario) {
      where = ' WHERE p.usuario_id = ? ';
      params = [userId];
    }

    const orderBy = hasFH ? 'p.`fecha_hora`' : (hasFecha ? 'p.`fecha`' : 'p.id');

    const sql = `
      SELECT p.id,
             ${selectEstado}
             ${selectFecha}
             GROUP_CONCAT(CONCAT(d.cantidad,'x ',pl.nombre) SEPARATOR ', ') AS resumen,
             SUM(d.cantidad * pl.precio) AS total_estimado
      FROM pedidos p
      JOIN pedido_detalles d ON d.pedido_id = p.id
      JOIN platos pl ON pl.id = d.plato_id
      ${where}
      GROUP BY p.id
      ORDER BY ${orderBy} DESC
      LIMIT 20
    `;
    const [rs] = await pool.query(sql, params);
    res.json(rs);
  } catch (e) {
    console.error('listarOrdenes:', e);
    res.status(500).json({ message: 'Error al obtener órdenes', error: e.sqlMessage || e.message });
  }
};
