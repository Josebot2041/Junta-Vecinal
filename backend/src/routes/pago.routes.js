const express = require('express');
const router = express.Router();
const pagoController = require('../controllers/pago.controller');
const { requirePermission } = require('../middlewares/auth.middleware');

router.post('/', pagoController.registrarPago);
router.get('/', requirePermission('Pagos', 'ver'), pagoController.listarPagos);
router.patch('/:id/cobrar', requirePermission('Pagos', 'editar'), pagoController.cobrarPago);
router.delete('/:id', requirePermission('Pagos', 'eliminar'), pagoController.eliminarPago);

module.exports = router;
