const { pool } = require('../config/db');
const estatutoService = require('./estatuto.service');
const { syncSaldoEstado } = require('./vecino.service');

class TareaService {
  // Lista todas las tareas con sus asignaciones (para Admin)
  async getAll() {
    const query = `
      SELECT
        t.id,
        t.titulo,
        t.descripcion,
        t.lugar,
        TO_CHAR(t.fecha_limite, 'YYYY-MM-DD') AS fecha_limite,
        t.asamblea_id,
        a.nombre AS asamblea_nombre,
        t.creado_en,
        COALESCE(
          JSON_AGG(
            JSON_BUILD_OBJECT(
              'vecino_id', v.id,
              'nombre', v.nombre,
              'manzano', v.manzano,
              'lote', v.lote,
              'estado', at.estado,
              'cumplido_en', at.cumplido_en
            ) ORDER BY v.nombre ASC
          ) FILTER (WHERE at.id IS NOT NULL),
          '[]'
        ) AS asignaciones
      FROM tareas t
      LEFT JOIN asambleas a ON a.id = t.asamblea_id
      LEFT JOIN asignaciones_tarea at ON at.tarea_id = t.id
      LEFT JOIN vecinos v ON v.id = at.vecino_id
      GROUP BY t.id, a.nombre
      ORDER BY t.fecha_limite DESC, t.id DESC;
    `;
    const { rows } = await pool.query(query);
    return rows.map((row) => {
      const asignaciones = Array.isArray(row.asignaciones) ? row.asignaciones : [];
      let estadoGeneral = 'Pendiente';
      if (asignaciones.length > 0) {
        const todasCumplidas = asignaciones.every((x) => x.estado === 'Cumplida');
        const hayPendiente = asignaciones.some((x) => x.estado === 'Pendiente');
        const hayIncumplida = asignaciones.some((x) => x.estado === 'Incumplida');
        if (todasCumplidas) estadoGeneral = 'Cumplida';
        else if (!hayPendiente && hayIncumplida) estadoGeneral = 'Incumplida';
      }
      return { ...row, estado: estadoGeneral };
    });
  }

  // Lista tareas asignadas a un vecino específico (para Portal Vecino)
  async getByVecinoId(vecinoId) {
    const query = `
      SELECT
        t.id,
        t.titulo,
        t.descripcion,
        t.lugar,
        TO_CHAR(t.fecha_limite, 'YYYY-MM-DD') AS fecha_limite,
        t.asamblea_id,
        a.nombre AS asamblea_nombre,
        t.creado_en,
        at.estado,
        at.cumplido_en
      FROM asignaciones_tarea at
      JOIN tareas t ON t.id = at.tarea_id
      LEFT JOIN asambleas a ON a.id = t.asamblea_id
      WHERE at.vecino_id = $1
      ORDER BY t.fecha_limite ASC, t.id DESC;
    `;
    const { rows } = await pool.query(query, [vecinoId]);
    return rows;
  }

  // Busca el vecino_id a partir del CI del usuario autenticado
  async getVecinoIdByCi(ci) {
    const { rows } = await pool.query('SELECT id FROM vecinos WHERE ci = $1 LIMIT 1', [ci]);
    return rows[0]?.id || null;
  }

  async create({ titulo, descripcion, lugar, fecha_limite, asamblea_id, vecino_ids }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const tareaRes = await client.query(
        `INSERT INTO tareas (titulo, descripcion, lugar, fecha_limite, asamblea_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, titulo, descripcion, lugar, TO_CHAR(fecha_limite, 'YYYY-MM-DD') AS fecha_limite, asamblea_id, creado_en`,
        [titulo, descripcion || '', lugar || '', fecha_limite, asamblea_id || null]
      );
      const tarea = tareaRes.rows[0];

      const ids = Array.isArray(vecino_ids)
        ? [...new Set(vecino_ids.map(Number).filter((n) => !Number.isNaN(n) && n > 0))]
        : [];

      for (const vid of ids) {
        await client.query(
          `INSERT INTO asignaciones_tarea (tarea_id, vecino_id, estado)
           VALUES ($1, $2, 'Pendiente')
           ON CONFLICT (tarea_id, vecino_id) DO NOTHING`,
          [tarea.id, vid]
        );
      }

      await client.query('COMMIT');
      return tarea;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async update(id, { titulo, descripcion, lugar, fecha_limite, asamblea_id, vecino_ids }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const res = await client.query(
        `UPDATE tareas
         SET titulo = COALESCE($1, titulo),
             descripcion = COALESCE($2, descripcion),
             lugar = COALESCE($3, lugar),
             fecha_limite = COALESCE($4, fecha_limite),
             asamblea_id = $5
         WHERE id = $6
         RETURNING id, titulo, descripcion, lugar, TO_CHAR(fecha_limite, 'YYYY-MM-DD') AS fecha_limite, asamblea_id, creado_en`,
        [titulo, descripcion, lugar, fecha_limite, asamblea_id || null, id]
      );
      const tarea = res.rows[0];
      if (!tarea) {
        await client.query('ROLLBACK');
        return null;
      }

      if (Array.isArray(vecino_ids)) {
        const ids = [...new Set(vecino_ids.map(Number).filter((n) => !Number.isNaN(n) && n > 0))];
        if (ids.length > 0) {
          await client.query(
            `DELETE FROM asignaciones_tarea WHERE tarea_id = $1 AND NOT (vecino_id = ANY($2::int[]))`,
            [id, ids]
          );
          for (const vid of ids) {
            await client.query(
              `INSERT INTO asignaciones_tarea (tarea_id, vecino_id, estado)
               VALUES ($1, $2, 'Pendiente')
               ON CONFLICT (tarea_id, vecino_id) DO NOTHING`,
              [id, vid]
            );
          }
        } else {
          await client.query(`DELETE FROM asignaciones_tarea WHERE tarea_id = $1`, [id]);
        }
      }

      await client.query('COMMIT');
      return tarea;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async delete(id) {
    const { rows } = await pool.query('DELETE FROM tareas WHERE id = $1 RETURNING *', [id]);
    return rows[0] || null;
  }

  // Actualiza estado de un vecino en una tarea y genera multa del Estatuto si pasa a Incumplida
  async updateAsignacionEstado(tareaId, vecinoId, nuevoEstado) {
    const prevRes = await pool.query(
      `SELECT at.estado, t.titulo
       FROM asignaciones_tarea at
       JOIN tareas t ON t.id = at.tarea_id
       WHERE at.tarea_id = $1 AND at.vecino_id = $2`,
      [tareaId, vecinoId]
    );
    if (prevRes.rows.length === 0) return null;

    const estadoAnterior = prevRes.rows[0].estado;
    const tituloTarea = prevRes.rows[0].titulo;

    const { rows } = await pool.query(
      `UPDATE asignaciones_tarea
       SET estado = $1,
           cumplido_en = CASE WHEN $1 = 'Cumplida' THEN CURRENT_TIMESTAMP ELSE NULL END
       WHERE tarea_id = $2 AND vecino_id = $3
       RETURNING *`,
      [nuevoEstado, tareaId, vecinoId]
    );

    let multaGenerada = null;
    if (nuevoEstado === 'Incumplida' && estadoAnterior !== 'Incumplida') {
      const multaEstatuto = await estatutoService.getMultaActivaPorCausal(
        'incumplimiento_tarea',
        'incumplimiento de tarea'
      );
      if (multaEstatuto && Number(multaEstatuto.monto) > 0) {
        const pagoRes = await pool.query(
          `INSERT INTO pagos (vecino_id, concepto, monto, estado)
           VALUES ($1, $2, $3, 'Pendiente')
           RETURNING *`,
          [
            vecinoId,
            `Multa por Incumplimiento de Tarea: ${tituloTarea}`,
            Number(multaEstatuto.monto),
          ]
        );
        multaGenerada = pagoRes.rows[0];
        await syncSaldoEstado(vecinoId);
      }
    }

    return { asignacion: rows[0], multaGenerada };
  }
}

module.exports = new TareaService();
