const tareaService = require('../services/tarea.service');

const getTareas = async (req, res) => {
  try {
    const rol = (req.user?.rol || '').toLowerCase();
    const { vecino_id } = req.query;

    if (rol === 'vecino') {
      const vid = vecino_id || (await tareaService.getVecinoIdByCi(req.user?.ci));
      if (!vid) return res.json([]);
      const tareas = await tareaService.getByVecinoId(vid);
      return res.json(tareas);
    }

    if (vecino_id) {
      const tareas = await tareaService.getByVecinoId(vecino_id);
      return res.json(tareas);
    }

    const tareas = await tareaService.getAll();
    res.json(tareas);
  } catch (error) {
    console.error('Error al obtener tareas:', error);
    res.status(500).json({ error: 'Error interno al obtener tareas comunitarias' });
  }
};

const createTarea = async (req, res) => {
  try {
    const { titulo, fecha_limite } = req.body;
    if (!titulo || !fecha_limite) {
      return res.status(400).json({ error: 'El título y la fecha límite son obligatorios' });
    }
    const nueva = await tareaService.create(req.body);
    res.status(201).json(nueva);
  } catch (error) {
    console.error('Error al crear tarea:', error);
    res.status(500).json({ error: 'Error al registrar la tarea comunitaria' });
  }
};

const updateTarea = async (req, res) => {
  try {
    const actualizada = await tareaService.update(req.params.id, req.body);
    if (!actualizada) return res.status(404).json({ error: 'Tarea no encontrada' });
    res.json(actualizada);
  } catch (error) {
    console.error('Error al actualizar tarea:', error);
    res.status(500).json({ error: 'Error al actualizar la tarea comunitaria' });
  }
};

const deleteTarea = async (req, res) => {
  try {
    const eliminada = await tareaService.delete(req.params.id);
    if (!eliminada) return res.status(404).json({ error: 'Tarea no encontrada' });
    res.json({ message: 'Tarea eliminada correctamente', data: eliminada });
  } catch (error) {
    console.error('Error al eliminar tarea:', error);
    res.status(500).json({ error: 'Error al eliminar la tarea comunitaria' });
  }
};

const updateAsignacion = async (req, res) => {
  try {
    const { id, vecinoId } = req.params;
    const { estado } = req.body;

    if (!['Pendiente', 'Cumplida', 'Incumplida'].includes(estado)) {
      return res.status(400).json({ error: 'Estado inválido. Use Pendiente, Cumplida o Incumplida' });
    }

    const resultado = await tareaService.updateAsignacionEstado(id, vecinoId, estado);
    if (!resultado) {
      return res.status(404).json({ error: 'Asignación no encontrada para esta tarea y vecino' });
    }

    res.json({
      message: resultado.multaGenerada
        ? `Estado actualizado a ${estado}. Se generó multa automática de Bs. ${Number(resultado.multaGenerada.monto).toFixed(2)}.`
        : `Estado actualizado a ${estado}.`,
      ...resultado,
    });
  } catch (error) {
    console.error('Error al actualizar asignación de tarea:', error);
    res.status(500).json({ error: 'Error al actualizar el estado de la asignación' });
  }
};

module.exports = {
  getTareas,
  createTarea,
  updateTarea,
  deleteTarea,
  updateAsignacion,
};
