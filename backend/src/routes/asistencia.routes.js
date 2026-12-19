const express = require('express');
const router = express.Router();
const {
  getAsistenciasByAsamblea,
  registerAsistencia,
  generateFines,
  solicitarJustificacion,
  listarJustificaciones,
  resolverJustificacion,
} = require('../controllers/asistencia.controller');
const { requirePermission } = require('../middlewares/auth.middleware');

// Justificaciones (vecino puede enviar POST; admin lista y resuelve)
router.get('/justificaciones', requirePermission('Asistencia', 'ver'), listarJustificaciones);
router.post('/justificaciones', solicitarJustificacion);
router.patch('/justificaciones/:id/resolver', requirePermission('Asistencia', 'editar'), resolverJustificacion);

router.get('/:asambleaId', requirePermission('Asistencia', 'ver'), getAsistenciasByAsamblea);
router.post('/attendance', requirePermission('Asistencia', 'crear'), registerAsistencia);
router.post('/fines/generate', requirePermission('Asistencia', 'crear'), generateFines);

module.exports = router;