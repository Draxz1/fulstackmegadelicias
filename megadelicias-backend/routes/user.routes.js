// routes/user.routes.js
const express = require('express');
const router = express.Router();
const pool = require('../db/connection');
const bcrypt = require('bcrypt'); // <— AÑADIR

// Obtener todos los usuarios
router.get('/', async (req, res) => {
  const [rows] = await pool.query('SELECT id, nombre, correo, rol, creado_en FROM usuarios'); // nunca envíes la contraseña
  res.json(rows);
});

// Crear usuario (AHORA CON HASH)
router.post('/', async (req, res) => {
  try {
    const { nombre, correo, contraseña, rol } = req.body;
    if (!nombre || !correo || !contraseña || !rol) {
      return res.status(400).json({ message: 'Faltan campos obligatorios' });
    }

    // hash de la contraseña
    const hashed = await bcrypt.hash(contraseña, 10);

    const creado_en = new Date();
    const [result] = await pool.query(
      'INSERT INTO usuarios (nombre, correo, contraseña, rol, creado_en) VALUES (?, ?, ?, ?, ?)',
      [nombre, correo, hashed, rol, creado_en]
    );
    return res.status(201).json({ id: result.insertId, message: 'Usuario creado' });
  } catch (err) {
    console.error('POST /api/usuarios error:', err);
    return res.status(500).json({ message: 'Error al crear usuario' });
  }
});

// Editar usuario (sin tocar contraseña)
router.put('/:id', async (req, res) => {
  try {
    const { nombre, correo, rol } = req.body;
    await pool.query(
      'UPDATE usuarios SET nombre = ?, correo = ?, rol = ? WHERE id = ?',
      [nombre, correo, rol, req.params.id]
    );
    res.sendStatus(200);
  } catch (err) {
    console.error('PUT /api/usuarios/:id error:', err);
    res.status(500).json({ message: 'Error al actualizar usuario' });
  }
});

// Cambiar contraseña (ruta dedicada, CON HASH)
router.put('/:id/password', async (req, res) => {
  try {
    const { nueva } = req.body;
    if (!nueva) return res.status(400).json({ message: 'Falta nueva contraseña' });

    const hashed = await bcrypt.hash(nueva, 10);
    await pool.query('UPDATE usuarios SET contraseña = ? WHERE id = ?', [hashed, req.params.id]);
    res.json({ message: 'Contraseña actualizada' });
  } catch (err) {
    console.error('PUT /api/usuarios/:id/password error:', err);
    res.status(500).json({ message: 'Error al actualizar contraseña' });
  }
});

// Eliminar usuario
router.delete('/:id', async (req, res) => {
  await pool.query('DELETE FROM usuarios WHERE id = ?', [req.params.id]);
  res.sendStatus(204);
});

module.exports = router;
