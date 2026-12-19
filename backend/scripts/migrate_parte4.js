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

async function migrateParte4() {
  try {
    // 1. Tabla tareas
    await pool.query(`
      CREATE TABLE IF NOT EXISTS tareas (
        id SERIAL PRIMARY KEY,
        titulo VARCHAR(200) NOT NULL,
        descripcion TEXT,
        lugar VARCHAR(150),
        fecha_limite DATE NOT NULL,
        asamblea_id INT REFERENCES asambleas(id) ON DELETE SET NULL,
        creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✓ Tabla tareas verificada');

    // 2. Tabla asignaciones_tarea
    await pool.query(`
      CREATE TABLE IF NOT EXISTS asignaciones_tarea (
        id SERIAL PRIMARY KEY,
        tarea_id INT NOT NULL REFERENCES tareas(id) ON DELETE CASCADE,
        vecino_id INT NOT NULL REFERENCES vecinos(id) ON DELETE CASCADE,
        estado VARCHAR(20) NOT NULL DEFAULT 'Pendiente'
          CHECK (estado IN ('Pendiente', 'Cumplida', 'Incumplida')),
        cumplido_en TIMESTAMP,
        UNIQUE(tarea_id, vecino_id)
      );
    `);
    console.log('✓ Tabla asignaciones_tarea verificada');

    console.log('Migración Parte 4 completada con éxito.');
  } catch (err) {
    console.error('Error en migración Parte 4:', err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

migrateParte4();
