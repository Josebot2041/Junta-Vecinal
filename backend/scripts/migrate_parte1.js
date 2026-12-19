const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 5432,
  database: process.env.DB_NAME || 'junta_vecinal',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
});

async function migrateParte1() {
  try {
    // 1. Agregar columna fecha_ingreso a vecinos si no existe
    await pool.query(`
      ALTER TABLE vecinos
      ADD COLUMN IF NOT EXISTS fecha_ingreso DATE DEFAULT CURRENT_DATE;
    `);
    console.log('✓ Columna fecha_ingreso verificada en vecinos');

    // 2. Actualizar restricción CHECK en asistencias y unificar 'excused' -> 'justified'
    await pool.query(`
      ALTER TABLE asistencias
      DROP CONSTRAINT IF EXISTS asistencias_estado_check;
    `);

    const resUnify = await pool.query(`
      UPDATE asistencias
      SET estado = 'justified'
      WHERE estado = 'excused';
    `);

    await pool.query(`
      ALTER TABLE asistencias
      ADD CONSTRAINT asistencias_estado_check
      CHECK (estado IN ('present', 'absent', 'justified'));
    `);
    console.log(`✓ Restricción actualizada y registros unificados (excused -> justified): ${resUnify.rowCount}`);

    console.log('Migración Parte 1 completada con éxito.');
  } catch (err) {
    console.error('Error en migración Parte 1:', err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

migrateParte1();
