const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { pool } = require('../src/config/db');

async function migrate() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Agregar columnas de autenticación, rol, cargo y estado a vecinos
    await client.query(`
      ALTER TABLE vecinos
      ADD COLUMN IF NOT EXISTS password VARCHAR(255),
      ADD COLUMN IF NOT EXISTS rol VARCHAR(20) NOT NULL DEFAULT 'vecino',
      ADD COLUMN IF NOT EXISTS cargo VARCHAR(50),
      ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT TRUE;
    `);

    // 2. Verificar si la tabla usuarios aún existe para migrar sus datos
    const tableCheck = await client.query(`SELECT to_regclass('public.usuarios') AS tbl`);
    if (tableCheck.rows[0]?.tbl) {
      const usuariosRes = await client.query(`SELECT * FROM usuarios ORDER BY id ASC`);
      const idMap = new Map(); // usuarios.id -> vecinos.id

      for (const u of usuariosRes.rows) {
        if (u.activo === false) {
          // Cuenta de prueba desactivada (ej. Juan Pérez): no sobrescribir vecinos
          continue;
        }

        let targetVecinoId = u.vecino_id;
        if (!targetVecinoId) {
          const vByCi = await client.query(`SELECT id FROM vecinos WHERE ci = $1 LIMIT 1`, [u.ci]);
          if (vByCi.rows.length > 0) {
            targetVecinoId = vByCi.rows[0].id;
          }
        }

        if (targetVecinoId) {
          await client.query(
            `UPDATE vecinos
             SET password = COALESCE($1, password),
                 rol = COALESCE($2, rol),
                 cargo = $3,
                 activo = $4
             WHERE id = $5`,
            [u.password, u.rol || 'vecino', u.cargo || null, u.activo !== false, targetVecinoId]
          );
          idMap.set(u.id, targetVecinoId);
        } else {
          // Cuenta técnica (ej. SuperAdmin) sin ficha previa en vecinos
          const inserted = await client.query(
            `INSERT INTO vecinos (nombre, ci, password, rol, cargo, activo, estado_cuenta, saldo)
             VALUES ($1, $2, $3, $4, $5, $6, 'Al día', 0.00)
             RETURNING id`,
            [u.nombre, u.ci, u.password, u.rol || 'admin', u.cargo || null, u.activo !== false]
          );
          idMap.set(u.id, inserted.rows[0].id);
        }
      }

      // 3. Remapear solicitudes_registro.revisado_por hacia vecinos.id
      const solFkRes = await client.query(`
        SELECT tc.constraint_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
        WHERE tc.table_name = 'solicitudes_registro'
          AND tc.constraint_type = 'FOREIGN KEY'
          AND kcu.column_name = 'revisado_por'
      `);
      for (const row of solFkRes.rows) {
        await client.query(`ALTER TABLE solicitudes_registro DROP CONSTRAINT IF EXISTS "${row.constraint_name}"`);
      }

      const solRows = await client.query(`SELECT id, revisado_por FROM solicitudes_registro WHERE revisado_por IS NOT NULL`);
      for (const s of solRows.rows) {
        const mappedId = idMap.get(s.revisado_por) || null;
        await client.query(`UPDATE solicitudes_registro SET revisado_por = $1 WHERE id = $2`, [mappedId, s.id]);
      }

      await client.query(`
        ALTER TABLE solicitudes_registro
        ADD CONSTRAINT solicitudes_registro_revisado_por_fkey
        FOREIGN KEY (revisado_por) REFERENCES vecinos(id) ON DELETE SET NULL;
      `);

      // 4. Eliminar tabla redundante usuarios
      await client.query(`DROP TABLE IF EXISTS usuarios CASCADE;`);
    }

    await client.query('COMMIT');
    console.log('Unificación de usuarios en vecinos completada correctamente.');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error al unificar tablas:', error);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
