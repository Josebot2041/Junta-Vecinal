const { pool } = require('../config/db');

class CargoService {
  async getCargosYPermisos() {
    const [directivaRes, permisosRes] = await Promise.all([
      pool.query(`
        SELECT d.id, d.cargo, d.descripcion_rol, d.vecino_id,
               TO_CHAR(d.fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
               v.nombre AS vecino_nombre, v.ci AS vecino_ci
        FROM directiva d
        LEFT JOIN vecinos v ON v.id = d.vecino_id
        ORDER BY d.id ASC
      `),
      pool.query(`
        SELECT id, rol_cargo, modulo, ver, crear, editar, eliminar
        FROM permisos
        ORDER BY id ASC
      `),
    ]);

    return {
      directiva: directivaRes.rows,
      permisos: permisosRes.rows,
    };
  }

  async updateCargoDirectiva(id, { vecino_id, fecha_inicio }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const currentRes = await client.query(
        'SELECT id, cargo, vecino_id FROM directiva WHERE id = $1 FOR UPDATE',
        [id]
      );
      const currentCargo = currentRes.rows[0];
      if (!currentCargo) {
        await client.query('ROLLBACK');
        return null;
      }

      const newVecinoId = vecino_id ? Number(vecino_id) : null;

      if (newVecinoId) {
        const userCheckRes = await client.query(
          `SELECT id, ci, rol, cargo, activo, password
           FROM vecinos
           WHERE id = $1
           LIMIT 1`,
          [newVecinoId]
        );
        if (userCheckRes.rows.length === 0) {
          const err = new Error('Vecino no encontrado');
          err.statusCode = 404;
          throw err;
        }
        const row = userCheckRes.rows[0];
        if (!row.password || row.activo === false) {
          const err = new Error('Este vecino no tiene una cuenta activa. Debe registrarse y ser aprobado primero');
          err.statusCode = 400;
          throw err;
        }
      }

      // Si había un titular anterior distinto, revertirlo a vecino si no tiene otro cargo
      const prevVecinoId = currentCargo.vecino_id;
      if (prevVecinoId && prevVecinoId !== newVecinoId) {
        const otherCargoRes = await client.query(
          'SELECT id, cargo FROM directiva WHERE vecino_id = $1 AND id <> $2 LIMIT 1',
          [prevVecinoId, id]
        );
        if (otherCargoRes.rows.length === 0) {
          await client.query(
            `UPDATE vecinos
             SET rol = 'vecino', cargo = NULL
             WHERE id = $1 AND COALESCE(cargo, '') <> 'SuperAdmin'`,
            [prevVecinoId]
          );
        } else {
          await client.query(
            `UPDATE vecinos
             SET cargo = $1
             WHERE id = $2 AND COALESCE(cargo, '') <> 'SuperAdmin'`,
            [otherCargoRes.rows[0].cargo, prevVecinoId]
          );
        }
      }

      const { rows } = await client.query(
        `UPDATE directiva
         SET vecino_id = $1,
             fecha_inicio = COALESCE($2, fecha_inicio),
             actualizado_en = CURRENT_TIMESTAMP
         WHERE id = $3
         RETURNING id, cargo, descripcion_rol, vecino_id, TO_CHAR(fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio`,
        [newVecinoId, fecha_inicio || null, id]
      );
      const cargoRow = rows[0];

      // Promover al nuevo titular a admin con el cargo asignado
      if (newVecinoId) {
        await client.query(
          `UPDATE vecinos
           SET rol = 'admin',
               cargo = $1
           WHERE id = $2`,
          [cargoRow.cargo, newVecinoId]
        );
      }

      await client.query('COMMIT');
      return cargoRow;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async savePermisosMatrix(permisosList) {
    if (!Array.isArray(permisosList)) return [];
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const p of permisosList) {
        await client.query(
          `INSERT INTO permisos (rol_cargo, modulo, ver, crear, editar, eliminar)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (rol_cargo, modulo)
           DO UPDATE SET
             ver = EXCLUDED.ver,
             crear = EXCLUDED.crear,
             editar = EXCLUDED.editar,
             eliminar = EXCLUDED.eliminar`,
          [
            p.rol_cargo,
            p.modulo,
            Boolean(p.ver),
            Boolean(p.crear),
            Boolean(p.editar),
            Boolean(p.eliminar),
          ]
        );
      }
      await client.query('COMMIT');
      const { rows } = await pool.query('SELECT * FROM permisos ORDER BY id ASC');
      return rows;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}

module.exports = new CargoService();
