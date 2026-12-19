const express = require('express');
const router = express.Router();
const { requirePermission } = require('../middlewares/auth.middleware');
const {
  getEgresos,
  getRendicionCuentas,
  createEgreso,
  updateEgreso,
  deleteEgreso,
} = require('../controllers/egreso.controller');

// Rendición de cuentas accesible para vecinos y admins (sin datos personales)
router.get('/rendicion', getRendicionCuentas);

// Gestión de egresos validada por permisos de directiva
router.get('/', requirePermission('Egresos', 'ver'), getEgresos);
router.post('/', requirePermission('Egresos', 'crear'), createEgreso);
router.put('/:id', requirePermission('Egresos', 'editar'), updateEgreso);
router.delete('/:id', requirePermission('Egresos', 'eliminar'), deleteEgreso);

module.exports = router;
