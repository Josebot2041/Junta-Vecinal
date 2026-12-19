const { pool } = require('../config/db');

class SolicitudService {
  async getSolicitudes(estado) {
    let query = `
      SELECT s.id, s.nombre, s.ci, s.telefono, s.manzano, s.lote, s.estado,
             s.motivo_rechazo, s.vecino_id, s.revisado_por, s.revisado_en, s.creado_en,
             v.nombre AS revisado_por_nombre
      FROM solicitudes_registro s
      LEFT JOIN vecinos v ON s.revisado_por = v.id
    `;
    const params = [];
    if (estado && estado !== 'Todas') {
      params.push(estado);
      query += ' WHERE s.estado = $1';
    }
    query += ' ORDER BY s.creado_en DESC';

    const { rows } = await pool.query(query, params);
    return rows;
  }

  async aprobarSolicitud(id, adminUserId) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const solRes = await client.query(
        'SELECT * FROM solicitudes_registro WHERE id = $1 FOR UPDATE',
        [id]
      );
      if (solRes.rows.length === 0) {
        const err = new Error('Solicitud no encontrada');
        err.statusCode = 404;
        throw err;
      }
      const sol = solRes.rows[0];
      if (sol.estado !== 'Pendiente') {
        const err = new Error(`La solicitud ya fue procesada (${sol.estado})`);
        err.statusCode = 400;
        throw err;
      }

      // Buscar o crear ficha en tabla unificada vecinos sin sobrescribir datos del padrón
      const existingVecino = await client.query(
        'SELECT id, password FROM vecinos WHERE ci = $1 LIMIT 1',
        [sol.ci]
      );
      if (existingVecino.rows.length > 0 && existingVecino.rows[0].password) {
        const err = new Error('Ya existe una cuenta de usuario registrada con este CI');
        err.statusCode = 409;
        throw err;
      }

      let vecinoId;
      let userRow;
      if (existingVecino.rows.length > 0) {
        vecinoId = existingVecino.rows[0].id;
        const activated = await client.query(
          `UPDATE vecinos
           SET password = $1, rol = 'vecino', cargo = NULL, activo = TRUE
           WHERE id = $2
           RETURNING id, ci, nombre, rol, activo`,
          [sol.password_hash, vecinoId]
        );
        userRow = activated.rows[0];
      } else {
        const newVecino = await client.query(
          `INSERT INTO vecinos (nombre, ci, telefono, manzano, lote, password, rol, cargo, activo, fecha_ingreso, estado_cuenta, saldo)
           VALUES ($1, $2, $3, $4, $5, $6, 'vecino', NULL, TRUE, CURRENT_DATE, 'Al día', 0.00)
           RETURNING id, ci, nombre, rol, activo`,
          [sol.nombre, sol.ci, sol.telefono || null, sol.manzano, sol.lote, sol.password_hash]
        );
        vecinoId = newVecino.rows[0].id;
        userRow = newVecino.rows[0];
      }

      // Marcar solicitud como Aprobada
      const updatedSol = await client.query(
        `UPDATE solicitudes_registro
         SET estado = 'Aprobada',
             vecino_id = $1,
             revisado_por = $2,
             revisado_en = CURRENT_TIMESTAMP
         WHERE id = $3
         RETURNING id, nombre, ci, telefono, manzano, lote, estado, vecino_id, revisado_por, revisado_en, creado_en`,
        [vecinoId, adminUserId, id]
      );

      await client.query('COMMIT');
      return {
        solicitud: updatedSol.rows[0],
        usuario: { ...userRow, vecino_id: vecinoId },
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async rechazarSolicitud(id, adminUserId, motivoRechazo) {
    const { rows } = await pool.query(
      `UPDATE solicitudes_registro
       SET estado = 'Rechazada',
           motivo_rechazo = $1,
           revisado_por = $2,
           revisado_en = CURRENT_TIMESTAMP
       WHERE id = $3 AND estado = 'Pendiente'
       RETURNING id, nombre, ci, telefono, manzano, lote, estado, motivo_rechazo, revisado_por, revisado_en, creado_en`,
      [motivoRechazo ? String(motivoRechazo).trim() : null, adminUserId, id]
    );
    if (rows.length === 0) {
      const check = await pool.query('SELECT id, estado FROM solicitudes_registro WHERE id = $1', [id]);
      if (check.rows.length === 0) {
        const err = new Error('Solicitud no encontrada');
        err.statusCode = 404;
        throw err;
      }
      const err = new Error(`La solicitud ya fue procesada (${check.rows[0].estado})`);
      err.statusCode = 400;
      throw err;
    }
    return rows[0];
  }
}

module.exports = new SolicitudService();
