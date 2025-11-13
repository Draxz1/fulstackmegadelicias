// controllers/seed.controller.js
// Carga/actualiza todos los platos del menú en la tabla `platos`

const pool = require('../db/connection'); // ⬅️ ajusta si tu pool está en otra ruta

// Crea la tabla `platos` si no existe (nombre, precio, categoria)
const SQL_CREATE_PLATOS = `
CREATE TABLE IF NOT EXISTS platos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(200) NOT NULL,
  precio DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  categoria VARCHAR(120) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
`;

// Intenta añadir índice único en nombre (si ya existe, ignoramos el error)
async function ensureUniqueIndex() {
  try {
    await pool.query(`ALTER TABLE platos ADD UNIQUE KEY uk_platos_nombre (nombre)`);
  } catch (e) {
    // Si ya existe el índice (ER_DUP_KEYNAME / ER_CANT_CREATE_TABLE), lo ignoramos
  }
}

// ⚠️ Menú del restaurante (nombre, precio L, categoría)
const MENU = [
  { nombre: "Mega Delis", precio: 90, categoria: "Delibaleadas" },
  { nombre: "Delis", precio: 60, categoria: "Delibaleadas" },

  { nombre: "Catracho", precio: 150, categoria: "Desayunos" },
  { nombre: "Americano", precio: 170, categoria: "Desayunos" },
  { nombre: "Panqueque", precio: 70, categoria: "Desayunos" },

  { nombre: "Torta Deli de camarones", precio: 195, categoria: "Tortas Deli" },
  { nombre: "Torta Deli de pollo", precio: 150, categoria: "Tortas Deli" },
  { nombre: "Torta Deli de jamón y queso", precio: 140, categoria: "Tortas Deli" },

  { nombre: "Almuerzo del día", precio: 210, categoria: "Almuerzo" },
  { nombre: "Cena típica", precio: 150, categoria: "Cena" },

  { nombre: "Nachos (chili o pollo)", precio: 180, categoria: "Para compartir" },
  { nombre: "Badass Fries", precio: 180, categoria: "Para compartir" },
  { nombre: "Crazy tostones", precio: 120, categoria: "Para compartir" },

  { nombre: "Hamburguesa de la casa", precio: 180, categoria: "Hamburguesa" },
  { nombre: "Megatostones de la casa", precio: 150, categoria: "Megatostones" },

  { nombre: "Alitas de la casa (6)", precio: 190, categoria: "Alitas" },
  { nombre: "Alitas de la casa (12)", precio: 360, categoria: "Alitas" },

  { nombre: "Sándwich Cubano", precio: 190, categoria: "Sandwich" },

  { nombre: "Fetuccini Alfredo", precio: 210, categoria: "Fetuccini" },
  { nombre: "Fetuccini con camarones", precio: 280, categoria: "Fetuccini" },
  { nombre: "Fetuccini con pollo", precio: 250, categoria: "Fetuccini" },

  { nombre: "Chuleta con tajadas (estilo costeño)", precio: 210, categoria: "Chuleta con tajadas" },
  { nombre: "Pollo chuco de la casa", precio: 210, categoria: "Pollo choco" },
  { nombre: "Chicken Fingers de la casa", precio: 180, categoria: "Chicken Finger" },

  { nombre: "Tostadas de camarón", precio: 150, categoria: "Tostadas" },
  { nombre: "Tostadas de pollo", precio: 100, categoria: "Tostadas" },

  { nombre: "Torta de arroz con leche", precio: 95, categoria: "Postres" },
  { nombre: "Cheesecake con salsa de vino tinto", precio: 110, categoria: "Postres" },
  { nombre: "Flan de coco", precio: 55, categoria: "Postres" },
  { nombre: "Pan de banano", precio: 45, categoria: "Postres" },

  { nombre: "Limonada", precio: 45, categoria: "Bebidas naturales" },
  { nombre: "Pataste", precio: 45, categoria: "Bebidas naturales" },
  { nombre: "Maracuyá", precio: 45, categoria: "Bebidas naturales" },
  { nombre: "Naranja", precio: 45, categoria: "Bebidas naturales" },
  { nombre: "Naranja / Remolacha", precio: 60, categoria: "Bebidas naturales" },
  { nombre: "Maracuyá / Zanahoria", precio: 60, categoria: "Bebidas naturales" },
  { nombre: "Naranja / Zanahoria", precio: 60, categoria: "Bebidas naturales" },
  { nombre: "Limonada menta", precio: 60, categoria: "Bebidas naturales" },
  { nombre: "Fruta de temporada", precio: 45, categoria: "Bebidas naturales" },
  { nombre: "Portátiles", precio: 35, categoria: "Bebidas naturales" },
  { nombre: "Fresco de lata", precio: 30, categoria: "Bebidas naturales" },

  { nombre: "Cerveza Corona", precio: 70, categoria: "Cervezas" },
  { nombre: "Cerveza Coors Light", precio: 70, categoria: "Cervezas" },
  { nombre: "Paquete de tortilla de harina", precio: 35, categoria: "Tortilla de harina" },

  { nombre: "Mojito", precio: 120, categoria: "Cócteles" },
  { nombre: "Shot de Guifiti", precio: 50, categoria: "Cócteles" },
  { nombre: "Hisienti", precio: 120, categoria: "Cócteles" },
  { nombre: "Cherry Island", precio: 130, categoria: "Cócteles" },
  { nombre: "Piña colada", precio: 130, categoria: "Cócteles" },
  { nombre: "Daiquiri de fresa", precio: 100, categoria: "Cócteles" },
  { nombre: "Tequila sunrise", precio: 120, categoria: "Cócteles" },
  { nombre: "Margarita", precio: 140, categoria: "Cócteles" },
  { nombre: "Michelada", precio: 100, categoria: "Cócteles" }
];

exports.seedMenu = async (req, res) => {
  try {
    // 1) Asegurar tabla
    await pool.query(SQL_CREATE_PLATOS);
    // 2) Asegurar índice único
    await ensureUniqueIndex();

    // 3) Upsert por nombre
    const SQL_UPSERT =
      "INSERT INTO platos (nombre, precio, categoria) VALUES (?, ?, ?) " +
      "ON DUPLICATE KEY UPDATE precio = VALUES(precio), categoria = VALUES(categoria)";

    for (const p of MENU) {
      await pool.query(SQL_UPSERT, [p.nombre, p.precio, p.categoria || null]);
    }
    res.status(201).json({ message: 'Menú cargado/actualizado', count: MENU.length });
  } catch (err) {
    console.error('seedMenu error:', err);
    res.status(500).json({ message: 'Error al cargar menú', error: err.code || String(err) });
  }
};
