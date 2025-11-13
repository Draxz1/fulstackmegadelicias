// controllers/caja.controller.js
const pool = require('../db/connection'); // ajusta si tu pool está en otra ruta

/* =========================
   Helpers
========================= */
function toMysqlDateTime(d) {
  return new Date(d).toISOString().slice(0, 19).replace('T', ' ');
}

async function getUltimoCierreHasta() {
  const [rows] = await pool.query('SELECT hasta FROM cierres_caja ORDER BY hasta DESC LIMIT 1');
  return rows.length ? rows[0].hasta : null;
}

/* =========================
   Ventas / Movimientos
========================= */
exports.crearVenta = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { total, metodo_pago, usuario_id, detalles = [], descripcion } = req.body;

    if (!Array.isArray(detalles) || detalles.length === 0) {
      return res.status(400).json({ message: 'Debe incluir al menos un detalle de plato' });
    }

    await conn.beginTransaction();

    // 1) Crear venta
    const [ventaRes] = await conn.query(
      'INSERT INTO ventas (total, metodo_pago, usuario_id) VALUES (?, ?, ?)',
      [total ?? 0, metodo_pago || 'Efectivo', usuario_id || null]
    );
    const ventaId = ventaRes.insertId;

    // 2) Insertar detalles (precio_unitario requerido; si no viene, lo tomamos de platos)
    for (const item of detalles) {
      const platoId = item.plato_id;
      const cantidad = Number(item.cantidad || 0);
      if (!platoId || !cantidad) {
        await conn.rollback();
        return res.status(400).json({ message: 'Cada detalle debe tener plato_id y cantidad > 0' });
      }

      let precioUnit = item.precio_unitario ?? item.precio;
      if (precioUnit == null) {
        const [rows] = await conn.query('SELECT precio FROM platos WHERE id = ?', [platoId]);
        if (!rows.length || rows[0].precio == null) {
          await conn.rollback();
          return res.status(400).json({ message: `No se encontró precio para el plato ${platoId}` });
        }
        precioUnit = rows[0].precio;
      }

      await conn.query(
        'INSERT INTO venta_detalles (venta_id, plato_id, cantidad, precio_unitario) VALUES (?, ?, ?, ?)',
        [ventaId, platoId, cantidad, precioUnit]
      );
    }

    // 3) Movimiento de caja (INGRESO) con metodo_pago
    await conn.query(
      'INSERT INTO movimiento_caja (tipo, monto, metodo_pago, descripcion, usuario_id) VALUES (?, ?, ?, ?, ?)',
      ['INGRESO', total ?? 0, metodo_pago || null, descripcion || 'Venta registrada', usuario_id || null]
    );

    await conn.commit();
    res.status(201).json({ message: 'Venta registrada', venta_id: ventaId });
  } catch (error) {
    try { await conn.rollback(); } catch {}
    console.error('Error en crearVenta:', error);
    res.status(500).json({ message: 'Error al registrar la venta' });
  } finally {
    try { conn.release(); } catch {}
  }
};

exports.listarMovimientos = async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM movimiento_caja ORDER BY fecha DESC');
    res.json(rows);
  } catch (error) {
    console.error('listarMovimientos error:', error);
    res.status(500).json({ message: 'Error al obtener movimientos de caja' });
  }
};

/* =========================
   Cierre de Caja
========================= */

// GET /api/caja/cierre/preview?desde=YYYY-MM-DD HH:mm:ss&hasta=YYYY-MM-DD HH:mm:ss
exports.previewCierre = async (req, res) => {
  try {
    let { desde, hasta } = req.query;

    // Si no pasan fechas: desde = último cierre (o 1900-01-01), hasta = ahora
    if (!hasta) hasta = new Date();
    if (!desde) {
      const ultimo = await getUltimoCierreHasta();
      desde = ultimo ? new Date(ultimo) : new Date('1900-01-01');
    }

    const desdeSql = toMysqlDateTime(desde);
    const hastaSql = toMysqlDateTime(hasta);

    // Totales por método
    const [metodos] = await pool.query(
      `SELECT COALESCE(metodo_pago, 'Sin método') AS metodo, SUM(monto) AS total
       FROM movimiento_caja
       WHERE tipo='INGRESO' AND fecha BETWEEN ? AND ?
       GROUP BY COALESCE(metodo_pago, 'Sin método')
       ORDER BY metodo`,
      [desdeSql, hastaSql]
    );

    const total_general = metodos.reduce((acc, r) => acc + Number(r.total || 0), 0);
    const efectivoRow = metodos.find((r) => r.metodo === 'Efectivo') || { total: 0 };
    const efectivo_esperado = Number(efectivoRow.total || 0);

    res.json({
      desde: desdeSql,
      hasta: hastaSql,
      total_general,
      efectivo_esperado,
      por_metodo: metodos
    });
  } catch (e) {
    console.error('previewCierre error:', e);
    res.status(500).json({ message: 'Error al calcular preview de cierre' });
  }
};

// POST /api/caja/cierre   body: { desde?, hasta?, efectivo_contado, observaciones? }
exports.crearCierre = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    let { desde, hasta, efectivo_contado, observaciones } = req.body;

    if (!hasta) hasta = new Date();
    if (!desde) {
      const ultimo = await getUltimoCierreHasta();
      desde = ultimo ? new Date(ultimo) : new Date('1900-01-01');
    }

    const desdeSql = toMysqlDateTime(desde);
    const hastaSql = toMysqlDateTime(hasta);

    // Recalcular totales por método en el rango
    const [metodos] = await conn.query(
      `SELECT COALESCE(metodo_pago, 'Sin método') AS metodo, SUM(monto) AS total
       FROM movimiento_caja
       WHERE tipo='INGRESO' AND fecha BETWEEN ? AND ?
       GROUP BY COALESCE(metodo_pago, 'Sin método')`,
      [desdeSql, hastaSql]
    );

    const total_general = metodos.reduce((acc, r) => acc + Number(r.total || 0), 0);
    const efectivoRow = metodos.find((r) => r.metodo === 'Efectivo') || { total: 0 };
    const efectivo_esperado = Number(efectivoRow.total || 0);

    const contado = Number(efectivo_contado || 0);
    const diferencia = contado - efectivo_esperado;

    await conn.beginTransaction();

    // Guardar cierre
    const [ins] = await conn.query(
      `INSERT INTO cierres_caja
       (usuario_id, desde, hasta, total_general, efectivo_esperado, efectivo_contado, diferencia, observaciones)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user?.id || null, // si tu auth setea req.user
        desdeSql,
        hastaSql,
        total_general,
        efectivo_esperado,
        contado,
        diferencia,
        observaciones || null
      ]
    );
    const cierre_id = ins.insertId;

    // Guardar totales por método
    for (const m of metodos) {
      await conn.query(
        `INSERT INTO cierre_metodos (cierre_id, metodo, total) VALUES (?, ?, ?)`,
        [cierre_id, m.metodo, m.total]
      );
    }

    await conn.commit();
    res.status(201).json({
      message: 'Cierre guardado',
      cierre_id,
      total_general,
      efectivo_esperado,
      efectivo_contado: contado,
      diferencia
    });
  } catch (e) {
    try { await conn.rollback(); } catch {}
    console.error('crearCierre error:', e);
    res.status(500).json({ message: 'Error al crear cierre' });
  } finally {
    try { conn.release(); } catch {}
  }
};

// GET /api/caja/cierres
exports.listarCierres = async (_req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT c.*,
        (SELECT JSON_ARRAYAGG(JSON_OBJECT('metodo', cm.metodo, 'total', cm.total))
         FROM cierre_metodos cm WHERE cm.cierre_id=c.id) AS metodos
       FROM cierres_caja c
       ORDER BY c.hasta DESC`
    );
    res.json(rows);
  } catch (e) {
    console.error('listarCierres error:', e);
    res.status(500).json({ message: 'Error al listar cierres' });
  }
};
