const { Router } = require('express');
const vecinoController = require('../controllers/vecino.controller');
const { requireAdmin, requirePermission } = require('../middlewares/auth.middleware');

const router = Router();

router.get('/mi-perfil', vecinoController.getMiPerfil);
router.get('/', requireAdmin, vecinoController.getVecinos);
router.post('/', requirePermission('Vecinos', 'crear'), vecinoController.createVecino);
router.put('/:id', requirePermission('Vecinos', 'editar'), vecinoController.updateVecino);
router.delete('/:id', requirePermission('Vecinos', 'eliminar'), vecinoController.deleteVecino);
router.get('/:id/historial', vecinoController.getHistorial);

module.exports = router;
