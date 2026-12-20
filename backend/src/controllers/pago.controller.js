const pagoService = require('../services/pago.service');
const vecinoService = require('../services/vecino.service');

// POST /api/pagos
const registrarPago = async (req, res, next) => {
  try {
    const pagoData = { ...req.body };
    const rol = (req.user?.rol || '').toLowerCase();

    if (rol === 'vecino') {
      const propio = await vecinoService.getByCi(req.user?.ci);
      if (!propio) {
        return res.status(403).json({ error: 'No existe un vecino asociado a tu cuenta' });
      }
      pagoData.vecino_id = propio.id;
    }

    const nuevoPago = await pagoService.crear(pagoData);
    res.status(201).json({ 
      message: 'Pago registrado con éxito', 
      data: nuevoPago 
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/pagos
const listarPagos = async (req, res, next) => {
  try {
    const pagos = await pagoService.obtenerTodos();
    res.status(200).json(pagos);
  } catch (error) {
    next(error);
  }
};

// PATCH /api/pagos/:id/cobrar
const cobrarPago = async (req, res, next) => {
  try {
    const pago = await pagoService.cobrarPago(req.params.id);
    if (!pago) return res.status(404).json({ error: 'Pago no encontrado' });
    res.status(200).json({ message: 'Pago marcado como cobrado', data: pago });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/pagos/:id/rechazar
const rechazarPago = async (req, res, next) => {
  try {
    const { motivo_rechazo } = req.body || {};
    const pago = await pagoService.rechazarPago(req.params.id, motivo_rechazo);
    if (!pago) return res.status(404).json({ error: 'Pago no encontrado' });
    res.status(200).json({ message: 'Comprobante rechazado', data: pago });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/pagos/:id/comprobante
const subirComprobanteDeuda = async (req, res, next) => {
  try {
    const { comprobante_url } = req.body || {};
    if (!comprobante_url) {
      return res.status(400).json({ error: 'La imagen del comprobante es requerida' });
    }

    const rol = (req.user?.rol || '').toLowerCase();
    let targetVecinoId = req.body?.vecino_id;
    if (rol === 'vecino') {
      const propio = await vecinoService.getByCi(req.user?.ci);
      if (!propio) {
        return res.status(403).json({ error: 'No existe un vecino asociado a tu cuenta' });
      }
      targetVecinoId = propio.id;
    }

    const pago = await pagoService.adjuntarComprobante(req.params.id, targetVecinoId, comprobante_url);
    if (!pago) {
      return res.status(404).json({ error: 'Deuda pendiente no encontrada para este vecino' });
    }
    res.status(200).json({ message: 'Comprobante adjuntado y enviado a revisión', data: pago });
  } catch (error) {
    next(error);
  }
};

// GET /api/pagos/config-qr
const getConfigQr = async (_req, res, next) => {
  try {
    const config = await pagoService.getConfigQr();
    res.status(200).json({ data: config });
  } catch (error) {
    next(error);
  }
};

// PUT /api/pagos/config-qr
const updateConfigQr = async (req, res, next) => {
  try {
    const config = await pagoService.updateConfigQr(req.body || {});
    res.status(200).json({
      message: 'Configuración de QR y cuenta bancaria actualizada',
      data: config,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/pagos/:id
const eliminarPago = async (req, res, next) => {
  try {
    const pago = await pagoService.eliminarPago(req.params.id);
    if (!pago) return res.status(404).json({ error: 'Pago no encontrado' });
    res.status(200).json({ message: 'Pago eliminado exitosamente', data: pago });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  registrarPago,
  listarPagos,
  cobrarPago,
  rechazarPago,
  subirComprobanteDeuda,
  getConfigQr,
  updateConfigQr,
  eliminarPago,
};
