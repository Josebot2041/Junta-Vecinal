const egresoService = require('../services/egreso.service');

const getEgresos = async (req, res) => {
  try {
    const { periodo, categoria } = req.query;
    const [egresos, resumen] = await Promise.all([
      egresoService.getAll({ periodo, categoria }),
      egresoService.getResumenGeneral(),
    ]);
    res.json({ egresos, resumen });
  } catch (error) {
    console.error('Error al obtener egresos:', error);
    res.status(500).json({ error: 'Error al obtener los egresos' });
  }
};

const getRendicionCuentas = async (req, res) => {
  try {
    const { periodo } = req.query;
    const data = await egresoService.getRendicionCuentas(periodo);
    res.json(data);
  } catch (error) {
    console.error('Error al obtener rendición de cuentas:', error);
    res.status(500).json({ error: 'Error al obtener la rendición de cuentas' });
  }
};

const createEgreso = async (req, res) => {
  try {
    const { concepto, monto } = req.body;
    if (!concepto || !monto || Number(monto) <= 0) {
      return res.status(400).json({ error: 'Concepto y monto mayor a 0 son requeridos' });
    }
    const nuevo = await egresoService.create({
      ...req.body,
      registrado_por: req.body.registrado_por || req.user?.nombre || 'Directiva OTB',
    });
    res.status(201).json(nuevo);
  } catch (error) {
    console.error('Error al registrar egreso:', error);
    res.status(500).json({ error: 'Error al registrar el egreso' });
  }
};

const updateEgreso = async (req, res) => {
  try {
    if (req.body.monto !== undefined && Number(req.body.monto) <= 0) {
      return res.status(400).json({ error: 'El monto debe ser mayor a 0' });
    }
    const actualizado = await egresoService.update(req.params.id, req.body);
    if (!actualizado) return res.status(404).json({ error: 'Egreso no encontrado' });
    res.json(actualizado);
  } catch (error) {
    console.error('Error al actualizar egreso:', error);
    res.status(500).json({ error: 'Error al actualizar el egreso' });
  }
};

const deleteEgreso = async (req, res) => {
  try {
    const eliminado = await egresoService.delete(req.params.id);
    if (!eliminado) return res.status(404).json({ error: 'Egreso no encontrado' });
    res.json({ message: 'Egreso eliminado correctamente', data: eliminado });
  } catch (error) {
    console.error('Error al eliminar egreso:', error);
    res.status(500).json({ error: 'Error al eliminar el egreso' });
  }
};

module.exports = {
  getEgresos,
  getRendicionCuentas,
  createEgreso,
  updateEgreso,
  deleteEgreso,
};
