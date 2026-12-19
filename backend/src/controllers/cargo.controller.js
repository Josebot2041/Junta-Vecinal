const cargoService = require('../services/cargo.service');

const getCargosYPermisos = async (_req, res) => {
  try {
    const data = await cargoService.getCargosYPermisos();
    res.json(data);
  } catch (error) {
    console.error('Error al obtener cargos y permisos:', error);
    res.status(500).json({ error: 'Error al obtener cargos y permisos' });
  }
};

const updateCargo = async (req, res) => {
  try {
    const updated = await cargoService.updateCargoDirectiva(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Cargo no encontrado' });
    res.json({
      message: 'Cargo de directiva actualizado. El cambio aplica al siguiente inicio de sesión de la persona.',
      data: updated,
    });
  } catch (error) {
    console.error('Error al actualizar cargo:', error);
    res.status(error.statusCode || 500).json({ error: error.message || 'Error al actualizar el cargo' });
  }
};

const savePermisos = async (req, res) => {
  try {
    const { permisos } = req.body;
    if (!Array.isArray(permisos)) {
      return res.status(400).json({ error: 'Se requiere el arreglo de permisos' });
    }
    const saved = await cargoService.savePermisosMatrix(permisos);
    res.json({
      message: 'Permisos guardados. Aplicarán al siguiente inicio de sesión.',
      permisos: saved,
    });
  } catch (error) {
    console.error('Error al guardar matriz de permisos:', error);
    res.status(500).json({ error: 'Error al guardar la matriz de permisos' });
  }
};

module.exports = {
  getCargosYPermisos,
  updateCargo,
  savePermisos,
};
