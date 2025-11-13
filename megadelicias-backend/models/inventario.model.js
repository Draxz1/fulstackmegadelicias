// models/inventario.model.js
const pool = require('../db/connection');

async function ensureSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS inventario_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      codigo VARCHAR(50) NULL,
      nombre VARCHAR(120) NOT NULL,
      categoria VARCHAR(80) NULL,
      stock INT NOT NULL DEFAULT 0,
      costo_unitario DECIMAL(10,2) NOT NULL DEFAULT 0.00,
      creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS inventario_movimientos (
      id INT AUTO_INCREMENT PRIMARY KEY,
      item_id INT NOT NULL,
      tipo ENUM('ENTRADA','SALIDA') NOT NULL,
      cantidad INT NOT NULL,
      costo_unitario DECIMAL(10,2) NULL,
      motivo VARCHAR(255) NULL,
      fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (item_id) REFERENCES inventario_items(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
    )
  `);
}

async function getItems() {
  await ensureSchema();
  const [rows] = await pool.query(`
    SELECT id, codigo, nombre, categoria, stock, costo_unitario
    FROM inventario_items
    ORDER BY nombre
  `);
  return rows;
}

async function getMovimientos() {
  await ensureSchema();
  const [rows] = await pool.query(`
    SELECT m.id, m.fecha, m.tipo, m.cantidad, m.costo_unitario, m.motivo,
           i.nombre AS item_nombre
    FROM inventario_movimientos m
    JOIN inventario_items i ON i.id = m.item_id
    ORDER BY m.fecha DESC, m.id DESC
    LIMIT 200
  `);
  return rows;
}

function isPosInt(n) {
  return Number.isInteger(n) && n > 0;
}
function isPosNumber(n) {
  return typeof n === 'number' && isFinite(n) && n > 0;
}

async function registrarMovimiento({ item_id, tipo, cantidad, costo_unitario = null, motivo = null }) {
  await ensureSchema();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[item]] = await conn.query('SELECT id, stock FROM inventario_items WHERE id = ?', [item_id]);
    if (!item) throw new Error('Item no encontrado');

    if (!(tipo === 'ENTRADA' || tipo === 'SALIDA')) throw new Error('Tipo inválido');
    if (!isPosInt(cantidad)) throw new Error('Cantidad inválida');

    if (tipo === 'ENTRADA') {
      if (!(costo_unitario === null || isPosNumber(costo_unitario))) {
        throw new Error('Costo unitario inválido');
      }
    } else {
      costo_unitario = null;
      if (item.stock < cantidad) throw new Error('Stock insuficiente');
    }

    const newStock = tipo === 'ENTRADA' ? item.stock + cantidad : item.stock - cantidad;
    await conn.query('UPDATE inventario_items SET stock = ? WHERE id = ?', [newStock, item_id]);

    await conn.query(
      `INSERT INTO inventario_movimientos (item_id, tipo, cantidad, costo_unitario, motivo)
       VALUES (?, ?, ?, ?, ?)`,
      [item_id, tipo, cantidad, costo_unitario, motivo]
    );

    await conn.commit();
    return { ok: true, stock: newStock };
  } catch (e) {
    try { await conn.rollback(); } catch {}
    throw e;
  } finally {
    try { conn.release(); } catch {}
  }
}

async function seedIfEmpty() {
  await ensureSchema();
  const [[c]] = await pool.query('SELECT COUNT(*) AS n FROM inventario_items');
  if (c.n > 0) return { seeded: false, count: c.n };

  const items = [
    ['PAN-HAMB',  'Pan para hamburguesa',  'Panadería',  200, 4.00],
    ['CARNE-RES', 'Carne de res molida',   'Carnes',     50,  120.00],
    ['QUESO-AM',  'Queso amarillo loncha', 'Lácteos',    100, 6.00],
    ['LECHUGA',   'Lechuga fresca',        'Verduras',   60,  12.00],
    ['TOMATE',    'Tomate',                'Verduras',   80,  10.00],
    ['CEBOLLA',   'Cebolla blanca',        'Verduras',   80,  8.00],
    ['SALSA-HP',  'Salsas ketchup/mostaza/mayo', 'Salsas', 40, 35.00],
    ['PAPAS',     'Papa para freír',       'Verduras',   100, 15.00],
    ['PAN-PERRO', 'Pan hot dog',           'Panadería',  150, 3.50],
    ['SALCHICHA', 'Salchicha',             'Carnes',     120, 7.50],
    ['ACEITE',    'Aceite vegetal (L)',    'Bodega',     30,  90.00],
    ['TORT-HAR',  'Tortilla de harina',    'Granos',     300, 3.00],
    ['TORT-MAIZ', 'Tortilla de maíz',      'Granos',     300, 2.50],
    ['FRT-REF',   'Frijoles refritos',     'Granos',     60,  20.00],
    ['MANTEQ',    'Mantequilla crema',     'Lácteos',    40,  30.00],
    ['QUESO-RA',  'Queso rallado',         'Lácteos',    50,  55.00],
    ['AGUACATE',  'Aguacate',              'Verduras',   40,  20.00],
    ['CHIPS',     'Tortilla chips (nachos)','Snacks',    80,  25.00],
    ['SLS-PICO',  'Pico de gallo',         'Salsas',     30,  28.00],
    ['ARROZ',     'Arroz',                 'Granos',     100, 12.00],
    ['POLLO-POR', 'Porciones de pollo',    'Carnes',     80,  45.00],
    ['ALITAS',    'Alitas de pollo',       'Carnes',     60,  70.00],
    ['BUF-SAU',   'Salsa buffalo',         'Salsas',     20,  60.00],
    ['BBQ-SAU',   'Salsa BBQ',             'Salsas',     20,  55.00],
    ['HARINA',    'Harina de trigo',       'Bodega',     50,  18.00],
    ['HUEVOS',    'Huevos',                'Lácteos',    100, 4.50],
    ['CAMARON',   'Camarón',               'Mariscos',   30,  180.00],
    ['PESCADO',   'Filete de pescado',     'Mariscos',   30,  160.00],
    ['MIX-MAR',   'Mix mariscos',          'Mariscos',   20,  220.00],
    ['LIMON',     'Limón',                 'Verduras',   80,  3.00],
    ['SAL',       'Sal',                   'Bodega',     40,  5.00],
    ['AZUCAR',    'Azúcar',                'Bodega',     40,  6.00],
    ['AJO',       'Ajo',                   'Verduras',   30,  10.00],
    ['CILANTRO',  'Cilantro',              'Verduras',   30,  8.00],
    ['PLATANO-V', 'Plátano verde',         'Verduras',   60,  14.00],
  ];

  await pool.query(
    `INSERT INTO inventario_items (codigo, nombre, categoria, stock, costo_unitario)
     VALUES ${items.map(() => '(?,?,?,?,?)').join(',')}`,
    items.flat()
  );

  const [[c2]] = await pool.query('SELECT COUNT(*) AS n FROM inventario_items');
  return { seeded: true, count: c2.n };
}

module.exports = {
  getItems,
  getMovimientos,
  registrarMovimiento,
  seedIfEmpty,
};
