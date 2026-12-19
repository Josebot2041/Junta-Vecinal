const express = require('express');
const router = express.Router();
const { requirePresidente } = require('../middlewares/auth.middleware');
const {
  getCargosYPermisos,
  updateCargo,
  savePermisos,
} = require('../controllers/cargo.controller');

router.get('/', requirePresidente, getCargosYPermisos);
router.put('/:id', requirePresidente, updateCargo);
router.put('/permisos/matriz', requirePresidente, savePermisos);

module.exports = router;
