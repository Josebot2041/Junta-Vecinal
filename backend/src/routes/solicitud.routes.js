const express = require('express');
const router = express.Router();
const solicitudController = require('../controllers/solicitud.controller');
const { requirePermission } = require('../middlewares/auth.middleware');

router.get('/', requirePermission('Vecinos', 'editar'), solicitudController.getSolicitudes);
router.patch('/:id/aprobar', requirePermission('Vecinos', 'editar'), solicitudController.aprobarSolicitud);
router.patch('/:id/rechazar', requirePermission('Vecinos', 'editar'), solicitudController.rechazarSolicitud);

module.exports = router;
