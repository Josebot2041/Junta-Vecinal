const express = require('express');
const router = express.Router();
const { requirePermission } = require('../middlewares/auth.middleware');
const {
  getTareas,
  createTarea,
  updateTarea,
  deleteTarea,
  updateAsignacion,
} = require('../controllers/tarea.controller');

router.get('/', getTareas);
router.post('/', requirePermission('Tareas', 'crear'), createTarea);
router.put('/:id', requirePermission('Tareas', 'editar'), updateTarea);
router.delete('/:id', requirePermission('Tareas', 'eliminar'), deleteTarea);
router.patch('/:id/asignaciones/:vecinoId', requirePermission('Tareas', 'editar'), updateAsignacion);

module.exports = router;
