const express = require('express');
const router = express.Router();
const { getPuntos, createPunto } = require('../controllers/punto.controller');
const { requireAdmin } = require('../middlewares/auth.middleware');

router.get('/', getPuntos);
router.post('/', requireAdmin, createPunto);

module.exports = router;
