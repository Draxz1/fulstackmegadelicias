// controllers/contabilidad.controller.js
const pool = require('../db/connection');

/* ========= helpers ========= */
const pad = (n)=> String(n).padStart(2, '0');
const ymd = (d)=> `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
function getRange(req){
  const hoy = new Date();
  const desde = req.query.fechaInicio || req.query.desde || '1900-01-01';
  const hasta = req.query.fechaFin    || req.query.hasta || ymd(hoy);
  return { desde, hasta };
}

/* ========= CUENTAS ========= */
exports.getCuentas = async (req, res) => {
  try {
    const [cols] = await pool.query('SHOW COLUMNS FROM cuentas_contables');
    const hasNivel         = cols.some(c => c.Field === 'nivel');
    const hasPadre         = cols.some(c => c.Field === 'padre_id');
    const hasSaldoInicial  = cols.some(c => c.Field === 'saldo_inicial');

    const select = [
      'id',
      'codigo',
      'nombre',
      'tipo',
      hasNivel ? 'nivel' : "(LENGTH(codigo)-LENGTH(REPLACE(codigo,'.',''))+1) AS nivel",
      hasPadre ? 'padre_id' : 'NULL AS padre_id',
      hasSaldoInicial ? 'saldo_inicial' : '0 AS saldo_inicial',
    ].join(', ');

    const [rows] = await pool.query(`SELECT ${select} FROM cuentas_contables ORDER BY codigo`);
    res.json(rows || []);
  } catch (e) {
    console.error('getCuentas:', e);
    res.status(500).json({ message: 'Error listando cuentas', error: e.sqlMessage || e.message });
  }
};

/* ========= LIBRO DIARIO ========= */
exports.getLibroDiario = async (req, res) => {
  try {
    const {desde, hasta} = getRange(req);
    const [rows] = await pool.query(`
      SELECT 
        a.id   AS asiento_id,
        a.fecha,
        a.descripcion,
        ''     AS referencia,               -- placeholder para no romper el front
        c.codigo AS cuenta_codigo,
        c.nombre AS cuenta_nombre,
        m.debe,
        m.haber
      FROM asientos_contables a
      JOIN movimientos_asiento m ON m.asiento_id = a.id
      JOIN cuentas_contables c    ON c.id = m.cuenta_id
      WHERE a.fecha BETWEEN ? AND ?
      ORDER BY a.fecha, a.id, c.codigo
    `, [desde, hasta]);

    res.json(rows || []);
  } catch (e) {
    console.error('getLibroDiario:', e);
    res.status(500).json({ message: 'Error listando libro diario', error: e.sqlMessage || e.message });
  }
};

/* ========= CREAR / ELIMINAR ASIENTO ========= */
exports.crearAsiento = async (req, res) => {
  const cn = await pool.getConnection();
  try {
    const { fecha, descripcion, referencia, movimientos } = req.body || {};
    if (!fecha || !Array.isArray(movimientos) || movimientos.length === 0) {
      return res.status(400).json({ message: 'Fecha y movimientos son obligatorios' });
    }

    let totalDebe = 0, totalHaber = 0;
    for (const m of movimientos) {
      const d = Number(m.debe||0), h = Number(m.haber||0);
      if ((d>0 && h>0) || (d===0 && h===0)) {
        return res.status(400).json({ message: 'Cada movimiento debe tener SOLO debe o SOLO haber (>0)' });
      }
      totalDebe += d; totalHaber += h;
    }
    if (Number(totalDebe.toFixed(2)) !== Number(totalHaber.toFixed(2))) {
      return res.status(400).json({ message: 'Asiento descuadrado: debe != haber' });
    }

    await cn.beginTransaction();

    const [ins] = await cn.query(
      `INSERT INTO asientos_contables (fecha, descripcion, referencia) VALUES (?,?,?)`,
      [fecha, descripcion || '', referencia || null]
    );
    const asientoId = ins.insertId;

    for (const m of movimientos) {
      await cn.query(
        `INSERT INTO movimientos_asiento (asiento_id, cuenta_id, debe, haber)
         VALUES (?,?,?,?)`,
        [asientoId, m.cuenta_id, Number(m.debe||0), Number(m.haber||0)]
      );
    }

    await cn.commit();
    res.status(201).json({ message: 'Asiento creado', id: asientoId });
  } catch (e) {
    await cn.rollback();
    console.error('crearAsiento:', e);
    res.status(500).json({ message: 'Error creando asiento', error: e.sqlMessage || e.message });
  } finally {
    cn.release();
  }
};

exports.eliminarAsiento = async (req, res) => {
  const cn = await pool.getConnection();
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ message: 'ID inválido' });

    await cn.beginTransaction();
    await cn.query(`DELETE FROM movimientos_asiento WHERE asiento_id=?`, [id]);
    const [r] = await cn.query(`DELETE FROM asientos_contables WHERE id=?`, [id]);

    await cn.commit();
    if (r.affectedRows === 0) return res.status(404).json({ message: 'Asiento no encontrado' });
    res.json({ message: 'Asiento eliminado' });
  } catch (e) {
    await cn.rollback();
    console.error('eliminarAsiento:', e);
    res.status(500).json({ message: 'Error eliminando asiento', error: e.sqlMessage || e.message });
  } finally {
    cn.release();
  }
};

/* ========= MAYORES ========= */
exports.getMayores = async (req, res) => {
  try {
    const {desde, hasta} = getRange(req);

    const [cols] = await pool.query(`SHOW COLUMNS FROM cuentas_contables`);
    const hasSaldoInicial  = cols.some(c => c.Field === 'saldo_inicial');

    const [rows] = await pool.query(`
      SELECT 
        c.id, c.codigo, c.nombre, c.tipo,
        SUM(m.debe)  AS debe,
        SUM(m.haber) AS haber,
        ${hasSaldoInicial ? 'c.saldo_inicial' : '0'} AS saldo_inicial
      FROM cuentas_contables c
      LEFT JOIN movimientos_asiento m 
        ON m.cuenta_id = c.id
      LEFT JOIN asientos_contables a
        ON a.id = m.asiento_id AND a.fecha BETWEEN ? AND ?
      GROUP BY c.id
      ORDER BY c.codigo
    `, [desde, hasta]);

    const data = rows.map(r => {
      const saldoMov = (Number(r.debe||0) - Number(r.haber||0));
      const saldo = Number(r.saldo_inicial||0) + saldoMov;
      return { ...r, debe: Number(r.debe||0), haber: Number(r.haber||0), saldo };
    });

    res.json(data);
  } catch (e) {
    console.error('getMayores:', e);
    res.status(500).json({ message: 'Error en mayores', error: e.sqlMessage || e.message });
  }
};

/* ========= BALANZA ========= */
exports.getBalanza = async (req, res) => {
  try {
    const {desde, hasta} = getRange(req);

    const [cols] = await pool.query(`SHOW COLUMNS FROM cuentas_contables`);
    const hasSaldoInicial  = cols.some(c => c.Field === 'saldo_inicial');

    const [rows] = await pool.query(`
      SELECT 
        c.id, c.codigo, c.nombre, c.tipo,
        SUM(m.debe)  AS debe,
        SUM(m.haber) AS haber,
        ${hasSaldoInicial ? 'c.saldo_inicial' : '0'} AS saldo_inicial
      FROM cuentas_contables c
      LEFT JOIN movimientos_asiento m 
        ON m.cuenta_id = c.id
      LEFT JOIN asientos_contables a
        ON a.id = m.asiento_id AND a.fecha BETWEEN ? AND ?
      GROUP BY c.id
      ORDER BY c.codigo
    `, [desde, hasta]);

    const data = rows.map(r => {
      const saldoMov = Number(r.debe||0) - Number(r.haber||0);
      const saldo = Number(r.saldo_inicial||0) + saldoMov;
      return {
        id: r.id, codigo: r.codigo, nombre: r.nombre, tipo: r.tipo,
        debe: Number(r.debe||0), haber: Number(r.haber||0),
        saldo_deudor:  saldo > 0 ? saldo : 0,
        saldo_acreedor: saldo < 0 ? Math.abs(saldo) : 0
      };
    });

    res.json(data);
  } catch (e) {
    console.error('getBalanza:', e);
    res.status(500).json({ message: 'Error en balanza', error: e.sqlMessage || e.message });
  }
};

/* ========= BALANCE GENERAL ========= */
exports.getBalanceGeneral = async (req, res) => {
  try {
    const {desde, hasta} = getRange(req);

    const [cols] = await pool.query(`SHOW COLUMNS FROM cuentas_contables`);
    const hasSaldoInicial  = cols.some(c => c.Field === 'saldo_inicial');

    const [rows] = await pool.query(`
      SELECT 
        c.id, c.codigo, c.nombre, c.tipo,
        SUM(m.debe)  AS debe,
        SUM(m.haber) AS haber,
        ${hasSaldoInicial ? 'c.saldo_inicial' : '0'} AS saldo_inicial
      FROM cuentas_contables c
      LEFT JOIN movimientos_asiento m 
        ON m.cuenta_id = c.id
      LEFT JOIN asientos_contables a
        ON a.id = m.asiento_id AND a.fecha BETWEEN ? AND ?
      GROUP BY c.id
    `, [desde, hasta]);

    const calcSaldo = (r) => Number(r.saldo_inicial||0) + (Number(r.debe||0) - Number(r.haber||0));

    const activos     = rows.filter(r => r.tipo?.toLowerCase() === 'activo').reduce((s,r)=>s+calcSaldo(r),0);
    const pasivos     = rows.filter(r => r.tipo?.toLowerCase() === 'pasivo').reduce((s,r)=>s+calcSaldo(r),0);
    const patrimonio  = rows.filter(r => ['patrimonio','capital'].includes((r.tipo||'').toLowerCase()))
                             .reduce((s,r)=>s+calcSaldo(r),0);

    res.json({
      totales: {
        activos: Number(activos.toFixed(2)),
        pasivos: Number(pasivos.toFixed(2)),
        patrimonio: Number(patrimonio.toFixed(2)),
      },
      detalle: rows.map(r => ({ ...r, saldo: calcSaldo(r) }))
    });
  } catch (e) {
    console.error('getBalanceGeneral:', e);
    res.status(500).json({ message: 'Error en balance general', error: e.sqlMessage || e.message });
  }
};
