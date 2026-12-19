const express = require('express');
const router = express.Router();
const {
  getAsambleas,
  createAsamblea,
  updateAsamblea,
  deleteAsamblea,
  confirmarAsistencia,
  getPreQuorum,
} = require('../controllers/asamblea.controller');
const { requirePermission } = require('../middlewares/auth.middleware');

router.get('/', getAsambleas);
router.post('/', requirePermission('Asambleas', 'crear'), createAsamblea);
router.put('/', requirePermission('Asambleas', 'editar'), updateAsamblea);
router.put('/:id', requirePermission('Asambleas', 'editar'), updateAsamblea);
router.delete('/', requirePermission('Asambleas', 'eliminar'), deleteAsamblea);
router.delete('/:id', requirePermission('Asambleas', 'eliminar'), deleteAsamblea);

router.post('/:id/confirmar', confirmarAsistencia);
router.get('/:id/pre-quorum', getPreQuorum);

module.exports = router;