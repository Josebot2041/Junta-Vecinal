const reporteService = require('../services/reporte.service');

const getAsistenciaYTareas = async (req, res) => {
  try {
    const { desde, hasta, asambleaId, vecinoId } = req.query;
    const data = await reporteService.getAsistenciaYTareas({
      desde,
      hasta,
      asambleaId,
      vecinoId,
    });
    res.json(data);
  } catch (error) {
    console.error('Error en reporte asistencia y tareas:', error);
    res.status(500).json({ error: 'Error al generar el reporte de asistencia y tareas' });
  }
};

const getFinanciero = async (req, res) => {
  try {
    const { mes, desde, hasta } = req.query;
    const data = await reporteService.getReporteFinanciero({ mes, desde, hasta });
    res.json(data);
  } catch (error) {
    console.error('Error en reporte financiero:', error);
    res.status(500).json({ error: 'Error al generar el reporte financiero' });
  }
};

module.exports = {
  getAsistenciaYTareas,
  getFinanciero,
};
