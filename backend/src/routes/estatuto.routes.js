const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../middlewares/auth.middleware');
const {
  getCuotas,
  createCuota,
  updateCuota,
  deleteCuota,
  getMultas,
  createMulta,
  updateMulta,
  deleteMulta,
} = require('../controllers/estatuto.controller');

// Cuotas
router.get('/cuotas', getCuotas);
router.post('/cuotas', requireAdmin, createCuota);
router.put('/cuotas/:id', requireAdmin, updateCuota);
router.delete('/cuotas/:id', requireAdmin, deleteCuota);

// Multas
router.get('/multas', getMultas);
router.post('/multas', requireAdmin, createMulta);
router.put('/multas/:id', requireAdmin, updateMulta);
router.delete('/multas/:id', requireAdmin, deleteMulta);

module.exports = router;
