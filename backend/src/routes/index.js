const express = require('express');
const router = express.Router();
const { query } = require('../config/db');
const { verifyToken, requireAdmin } = require('../middlewares/auth.middleware');
const authRoutes = require('./auth.routes');
const vecinoRoutes = require('./vecino.routes');
const pagoRoutes = require('./pago.routes');
const asambleaRoutes = require('./asamblea.routes');
const asistenciaRoutes = require('./asistencia.routes');
const comunicadoRoutes = require('./comunicado.routes');
const puntoRoutes = require('./punto.routes');
const estatutoRoutes = require('./estatuto.routes');
const tareaRoutes = require('./tarea.routes');
const egresoRoutes = require('./egreso.routes');
const reporteRoutes = require('./reporte.routes');
const cargoRoutes = require('./cargo.routes');
const solicitudRoutes = require('./solicitud.routes');

// Endpoints públicos de autenticación
router.use('/auth', authRoutes);

// A partir de aquí todas las rutas requieren JWT válido
router.use(verifyToken);

// Endpoint principal
router.get('/', (req, res) => {
  res.json({
    message: 'API de Junta Vecinal activa',
    endpoints: {
      health: '/api/health',
      testDb: '/api/test-db',
      login: 'POST /api/auth/login',
      vecinos: '/api/vecinos',
      puntosComunitarios: '/api/puntos-comunitarios'
    }
  });
});

// Comprobaciones
router.get('/health', async (req, res) => {
  try {
    const result = await query('SELECT NOW()');
    res.json({ status: 'ok', timestamp: result.rows[0].now });
  } catch (error) {
    res.status(503).json({ status: 'error', message: error.message });
  }
});

if (process.env.NODE_ENV !== 'production') {
  router.get('/test-db', requireAdmin, async (req, res) => {
    try {
      const result = await query('SELECT id, ci, nombre, rol, cargo, activo FROM vecinos');
      res.json({ status: 'success', total: result.rows.length, usuarios: result.rows });
    } catch (error) {
      res.status(500).json({ status: 'error', message: error.message });
    }
  });
}

// Registrar módulos de rutas protegidos
router.use('/vecinos', vecinoRoutes);
router.use('/pagos', pagoRoutes);
router.use('/asambleas', asambleaRoutes);
router.use('/asistencias', asistenciaRoutes);
router.use('/comunicados', comunicadoRoutes);
router.use('/puntos-comunitarios', puntoRoutes);
router.use('/estatuto', estatutoRoutes);
router.use('/tareas', tareaRoutes);
router.use('/egresos', egresoRoutes);
router.use('/reportes', reporteRoutes);
router.use('/cargos', cargoRoutes);
router.use('/solicitudes', solicitudRoutes);

module.exports = router;