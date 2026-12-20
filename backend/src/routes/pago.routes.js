const express = require('express');
const router = express.Router();
const pagoController = require('../controllers/pago.controller');
const { requirePermission } = require('../middlewares/auth.middleware');

router.get('/config-qr', pagoController.getConfigQr);
router.put('/config-qr', requirePermission('Pagos', 'editar'), pagoController.updateConfigQr);

router.post('/', pagoController.registrarPago);
router.get('/', requirePermission('Pagos', 'ver'), pagoController.listarPagos);
router.patch('/:id/comprobante', pagoController.subirComprobanteDeuda);
router.patch('/:id/cobrar', requirePermission('Pagos', 'editar'), pagoController.cobrarPago);
router.patch('/:id/rechazar', requirePermission('Pagos', 'editar'), pagoController.rechazarPago);
router.delete('/:id', requirePermission('Pagos', 'eliminar'), pagoController.eliminarPago);

module.exports = router;
