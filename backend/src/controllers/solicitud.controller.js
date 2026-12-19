const solicitudService = require('../services/solicitud.service');

const getSolicitudes = async (req, res) => {
  try {
    const { estado } = req.query;
    const solicitudes = await solicitudService.getSolicitudes(estado);
    res.json({ status: 'success', data: solicitudes });
  } catch (error) {
    console.error('Error al listar solicitudes:', error);
    res.status(500).json({ status: 'error', message: 'Error al obtener solicitudes de registro' });
  }
};

const aprobarSolicitud = async (req, res) => {
  try {
    const result = await solicitudService.aprobarSolicitud(req.params.id, req.user.id);
    res.json({
      status: 'success',
      message: 'Solicitud aprobada y cuenta de vecino habilitada',
      data: result,
    });
  } catch (error) {
    console.error('Error al aprobar solicitud:', error);
    res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.message || 'Error al aprobar la solicitud',
    });
  }
};

const rechazarSolicitud = async (req, res) => {
  try {
    const { motivo_rechazo } = req.body || {};
    const result = await solicitudService.rechazarSolicitud(req.params.id, req.user.id, motivo_rechazo);
    res.json({
      status: 'success',
      message: 'Solicitud rechazada',
      data: result,
    });
  } catch (error) {
    console.error('Error al rechazar solicitud:', error);
    res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.message || 'Error al rechazar la solicitud',
    });
  }
};

module.exports = {
  getSolicitudes,
  aprobarSolicitud,
  rechazarSolicitud,
};
