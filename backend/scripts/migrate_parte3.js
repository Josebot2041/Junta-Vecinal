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

async function migrateParte3() {
  try {
    // 1. Tabla tipos_cuota
    await pool.query(`
      CREATE TABLE IF NOT EXISTS tipos_cuota (
        id SERIAL PRIMARY KEY,
        tipo VARCHAR(60) NOT NULL,
        descripcion TEXT,
        monto NUMERIC(10, 2) NOT NULL CHECK (monto > 0),
        periodicidad VARCHAR(40) NOT NULL DEFAULT 'Mensual',
        estado VARCHAR(20) NOT NULL DEFAULT 'Activa',
        creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✓ Tabla tipos_cuota verificada');

    // 2. Tabla tipos_multa
    await pool.query(`
      CREATE TABLE IF NOT EXISTS tipos_multa (
        id SERIAL PRIMARY KEY,
        causal VARCHAR(150) NOT NULL,
        codigo VARCHAR(60) UNIQUE,
        monto NUMERIC(10, 2) NOT NULL CHECK (monto > 0),
        descripcion TEXT,
        estado VARCHAR(20) NOT NULL DEFAULT 'Activa',
        creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✓ Tabla tipos_multa verificada');

    // 3. Seed inicial tipos_cuota si está vacía
    const cuotasCount = await pool.query('SELECT COUNT(*)::int AS total FROM tipos_cuota');
    if (cuotasCount.rows[0].total === 0) {
      await pool.query(`
        INSERT INTO tipos_cuota (tipo, descripcion, monto, periodicidad, estado)
        VALUES
          ('Cuota ordinaria', 'Mantenimiento de áreas verdes y sede social', 20.00, 'Mensual', 'Activa'),
          ('Cuota extraordinaria', 'Aporte para refacción de alcantarillado', 50.00, 'Única vez', 'Activa'),
          ('Cuota ordinaria', 'Seguridad vecinal y luminarias (Gestión anterior)', 15.00, 'Mensual', 'Inactiva');
      `);
      console.log('✓ Datos iniciales insertados en tipos_cuota');
    }

    // 4. Seed inicial tipos_multa si está vacía
    const multasCount = await pool.query('SELECT COUNT(*)::int AS total FROM tipos_multa');
    if (multasCount.rows[0].total === 0) {
      await pool.query(`
        INSERT INTO tipos_multa (causal, codigo, monto, descripcion, estado)
        VALUES
          ('Inasistencia sin licencia', 'inasistencia_asamblea', 30.00, 'Falta injustificada a asamblea general ordinaria o extraordinaria convocada con 48 horas.', 'Activa'),
          ('Incumplimiento de tarea comunitaria', 'incumplimiento_tarea', 40.00, 'No participación en jornadas de limpieza, mantenimiento de calles o trabajos comunales programados.', 'Activa');
      `);
      console.log('✓ Datos iniciales insertados en tipos_multa');
    }

    console.log('Migración Parte 3 completada con éxito.');
  } catch (err) {
    console.error('Error en migración Parte 3:', err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

migrateParte3();
