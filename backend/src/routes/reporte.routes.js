const express = require('express');
const router = express.Router();
const { requirePermission } = require('../middlewares/auth.middleware');
const { getAsistenciaYTareas, getFinanciero } = require('../controllers/reporte.controller');

router.get('/asistencia-tareas', requirePermission('Reportes', 'ver'), getAsistenciaYTareas);
router.get('/financiero', requirePermission('Reportes', 'ver'), getFinanciero);

module.exports = router;
