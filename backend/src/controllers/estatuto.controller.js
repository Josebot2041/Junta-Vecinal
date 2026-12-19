const estatutoService = require('../services/estatuto.service');

const getCuotas = async (_req, res) => {
  try {
    const cuotas = await estatutoService.getCuotas();
    res.json(cuotas);
  } catch (error) {
    console.error('Error al obtener tipos de cuota:', error);
    res.status(500).json({ error: 'Error al obtener los tipos de cuota' });
  }
};

const createCuota = async (req, res) => {
  try {
    const { tipo, monto } = req.body;
    if (!tipo || !monto || Number(monto) <= 0) {
      return res.status(400).json({ error: 'Tipo de cuota y monto mayor a 0 son requeridos' });
    }
    const nueva = await estatutoService.createCuota(req.body);
    res.status(201).json(nueva);
  } catch (error) {
    console.error('Error al crear tipo de cuota:', error);
    res.status(500).json({ error: 'Error al registrar el tipo de cuota' });
  }
};

const updateCuota = async (req, res) => {
  try {
    const { id } = req.params;
    if (req.body.monto !== undefined && Number(req.body.monto) <= 0) {
      return res.status(400).json({ error: 'El monto debe ser mayor a 0' });
    }
    const actualizada = await estatutoService.updateCuota(id, req.body);
    if (!actualizada) return res.status(404).json({ error: 'Tipo de cuota no encontrado' });
    res.json(actualizada);
  } catch (error) {
    console.error('Error al actualizar tipo de cuota:', error);
    res.status(500).json({ error: 'Error al actualizar el tipo de cuota' });
  }
};

const deleteCuota = async (req, res) => {
  try {
    const eliminada = await estatutoService.deleteCuota(req.params.id);
    if (!eliminada) return res.status(404).json({ error: 'Tipo de cuota no encontrado' });
    res.json({ message: 'Tipo de cuota eliminado', data: eliminada });
  } catch (error) {
    console.error('Error al eliminar tipo de cuota:', error);
    res.status(500).json({ error: 'Error al eliminar el tipo de cuota' });
  }
};

const getMultas = async (_req, res) => {
  try {
    const multas = await estatutoService.getMultas();
    res.json(multas);
  } catch (error) {
    console.error('Error al obtener tipos de multa:', error);
    res.status(500).json({ error: 'Error al obtener los tipos de multa' });
  }
};

const createMulta = async (req, res) => {
  try {
    const { causal, monto } = req.body;
    if (!causal || !monto || Number(monto) <= 0) {
      return res.status(400).json({ error: 'Causal y monto mayor a 0 son requeridos' });
    }
    const nueva = await estatutoService.createMulta(req.body);
    res.status(201).json(nueva);
  } catch (error) {
    console.error('Error al crear tipo de multa:', error);
    res.status(500).json({ error: 'Error al registrar el tipo de multa' });
  }
};

const updateMulta = async (req, res) => {
  try {
    const { id } = req.params;
    if (req.body.monto !== undefined && Number(req.body.monto) <= 0) {
      return res.status(400).json({ error: 'El monto debe ser mayor a 0' });
    }
    const actualizada = await estatutoService.updateMulta(id, req.body);
    if (!actualizada) return res.status(404).json({ error: 'Tipo de multa no encontrado' });
    res.json(actualizada);
  } catch (error) {
    console.error('Error al actualizar tipo de multa:', error);
    res.status(500).json({ error: 'Error al actualizar el tipo de multa' });
  }
};

const deleteMulta = async (req, res) => {
  try {
    const eliminada = await estatutoService.deleteMulta(req.params.id);
    if (!eliminada) return res.status(404).json({ error: 'Tipo de multa no encontrado' });
    res.json({ message: 'Tipo de multa eliminado', data: eliminada });
  } catch (error) {
    console.error('Error al eliminar tipo de multa:', error);
    res.status(500).json({ error: 'Error al eliminar el tipo de multa' });
  }
};

module.exports = {
  getCuotas,
  createCuota,
  updateCuota,
  deleteCuota,
  getMultas,
  createMulta,
  updateMulta,
  deleteMulta,
};
