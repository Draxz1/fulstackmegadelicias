// server.js
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// ⬇️ Rutas
const authRoutes = require('./routes/auth.routes');
app.use('/api/auth', authRoutes);

const userRoutes = require('./routes/user.routes');
app.use('/api/usuarios', userRoutes);

const platoRoutes = require('./routes/plato.routes');
app.use('/api/platos', platoRoutes);

const cocinaRoutes = require('./routes/cocina.routes');
app.use('/api/cocina', cocinaRoutes);

const inventarioRoutes = require('./routes/inventario.routes');
app.use('/api/inventario', inventarioRoutes);

const meseroRoutes = require('./routes/mesero.routes');
app.use('/api/mesero', meseroRoutes);

const seedRoutes = require('./routes/seed.routes');
app.use('/api', seedRoutes);

app.use('/api', require('./routes/seed.routes'));

// ⬇️⬇️ AÑADE ESTAS DOS LÍNEAS
const cajaRoutes = require('./routes/caja.routes');
app.use('/api/caja', cajaRoutes);
// ⬆️⬆️

// (si tienes más, déjalas)
const contabilidadRoutes = require('./routes/contabilidad.routes');
app.use('/api/contabilidad', contabilidadRoutes);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Servidor corriendo en puerto ${PORT}`));
