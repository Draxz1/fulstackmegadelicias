const pool = require('../db/connection');

exports.obtenerVentas = async (req, res) => {
  try {
    const [ventas] = await pool.query(`
      SELECT v.id, v.orden_id, p.nombre AS plato, v.cantidad, v.precio_unitario, v.total, v.fecha
      FROM ventas v
      JOIN platos p ON v.plato_id = p.id
      ORDER BY v.fecha DESC
    `);
    res.json(ventas);
  } catch (error) {
    console.error('Error al obtener ventas:', error);
    res.status(500).json({ message: 'Error interno' });
  }
};

exports.cierreDiario = async (req, res) => {
  try {
    const [ventas] = await pool.query(`
      SELECT DATE(fecha) AS fecha, SUM(total) AS total_dia
      FROM ventas
      WHERE DATE(fecha) = CURDATE()
      GROUP BY DATE(fecha)
    `);
    res.json(ventas[0] || { fecha: new Date().toISOString().split('T')[0], total_dia: 0 });
  } catch (error) {
    console.error('Error en cierre diario:', error);
    res.status(500).json({ message: 'Error interno' });
  }
};

exports.cierreMensual = async (req, res) => {
  try {
    const [ventas] = await pool.query(`
      SELECT DATE_FORMAT(fecha, '%Y-%m') AS mes, SUM(total) AS total_mes
      FROM ventas
      WHERE MONTH(fecha) = MONTH(CURDATE()) AND YEAR(fecha) = YEAR(CURDATE())
      GROUP BY DATE_FORMAT(fecha, '%Y-%m')
    `);
    res.json(ventas[0] || { mes: new Date().toISOString().slice(0, 7), total_mes: 0 });
  } catch (error) {
    console.error('Error en cierre mensual:', error);
    res.status(500).json({ message: 'Error interno' });
  }
};

exports.limpiarOrdenesDelDia = async (req, res) => {
  const conn = await pool.getConnection();
  await conn.beginTransaction();

  try {
    await conn.query('DELETE FROM orden_detalles WHERE orden_id IN (SELECT id FROM ordenes WHERE DATE(fecha) = CURDATE())');
    await conn.query('DELETE FROM ordenes WHERE DATE(fecha) = CURDATE()');
    await conn.commit();
    res.json({ message: 'Órdenes del día eliminadas (historial de ventas no afectado)' });
  } catch (error) {
    await conn.rollback();
    console.error('Error al limpiar órdenes del día:', error);
    res.status(500).json({ message: 'Error interno' });
  } finally {
    conn.release();
  }
};
