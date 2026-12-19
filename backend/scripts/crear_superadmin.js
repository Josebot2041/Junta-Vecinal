const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const { pool } = require('../src/config/db');

async function crearSuperAdmin() {
  const ci = (process.env.SUPERADMIN_CI || '').trim();
  const nombre = (process.env.SUPERADMIN_NOMBRE || 'SuperAdmin OTB').trim();
  const password = process.env.SUPERADMIN_PASSWORD || '';

  if (!ci || !password) {
    console.error('Error: Debes definir SUPERADMIN_CI y SUPERADMIN_PASSWORD en backend/.env');
    process.exit(1);
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const existing = await pool.query(
      'SELECT id FROM vecinos WHERE ci = $1 LIMIT 1',
      [ci]
    );

    if (existing.rows.length > 0) {
      await pool.query(
        `UPDATE vecinos
         SET nombre = $1, password = $2, rol = 'admin', cargo = 'SuperAdmin', activo = TRUE
         WHERE id = $3`,
        [nombre, passwordHash, existing.rows[0].id]
      );
      console.log(`SuperAdmin actualizado correctamente en vecinos (CI: ${ci}).`);
    } else {
      await pool.query(
        `INSERT INTO vecinos (nombre, ci, password, rol, cargo, activo, estado_cuenta, saldo)
         VALUES ($1, $2, $3, 'admin', 'SuperAdmin', TRUE, 'Al día', 0.00)`,
        [nombre, ci, passwordHash]
      );
      console.log(`SuperAdmin creado correctamente en vecinos (CI: ${ci}).`);
    }
  } catch (error) {
    console.error('Error al crear/actualizar SuperAdmin:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

crearSuperAdmin();
