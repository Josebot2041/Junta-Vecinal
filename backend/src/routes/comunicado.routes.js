const express = require('express');
const router = express.Router();
const comunicadoController = require('../controllers/comunicado.controller');
const { requirePermission } = require('../middlewares/auth.middleware');

router.get('/', comunicadoController.listar);
router.get('/:id', comunicadoController.obtenerPorId);
router.post('/', requirePermission('Comunicados', 'crear'), comunicadoController.crear);
router.put('/:id', requirePermission('Comunicados', 'editar'), comunicadoController.actualizar);
router.delete('/:id', requirePermission('Comunicados', 'eliminar'), comunicadoController.eliminar);

module.exports = router;
