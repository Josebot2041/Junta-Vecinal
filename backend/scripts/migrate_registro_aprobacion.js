const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { pool } = require('../src/config/db');

async function migrate() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Agregar columnas vecino_id y activo a usuarios
    await client.query(`
      ALTER TABLE usuarios
      ADD COLUMN IF NOT EXISTS vecino_id INT REFERENCES vecinos(id) ON DELETE SET NULL;
    `);
    await client.query(`
      ALTER TABLE usuarios
      ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT TRUE;
    `);

    // 2. Desactivar la cuenta de prueba aislada "Juan Pérez" sin borrarla
    await client.query(`
      UPDATE usuarios
      SET activo = FALSE
      WHERE ci = '1234567' AND rol = 'admin';
    `);

    // 3. Vincular cuentas de vecinos existentes con su ficha en vecinos por CI
    await client.query(`
      UPDATE usuarios u
      SET vecino_id = v.id
      FROM vecinos v
      WHERE u.ci = v.ci AND u.rol = 'vecino' AND u.vecino_id IS NULL;
    `);

    // 4. Crear tabla solicitudes_registro
    await client.query(`
      CREATE TABLE IF NOT EXISTS solicitudes_registro (
        id SERIAL PRIMARY KEY,
        nombre VARCHAR(100) NOT NULL,
        ci VARCHAR(20) NOT NULL,
        telefono VARCHAR(20),
        manzano VARCHAR(50) NOT NULL,
        lote VARCHAR(50) NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        estado VARCHAR(20) NOT NULL DEFAULT 'Pendiente',
        motivo_rechazo TEXT,
        vecino_id INT REFERENCES vecinos(id) ON DELETE SET NULL,
        revisado_por INT REFERENCES usuarios(id) ON DELETE SET NULL,
        revisado_en TIMESTAMP,
        creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query('COMMIT');
    console.log('Migración de registro con aprobación y usuarios completada correctamente.');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error en migración:', error);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
