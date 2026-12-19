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

async function migrateParte5() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS egresos (
        id SERIAL PRIMARY KEY,
        concepto VARCHAR(255) NOT NULL,
        monto NUMERIC(10, 2) NOT NULL CHECK (monto > 0),
        fecha DATE NOT NULL DEFAULT CURRENT_DATE,
        categoria VARCHAR(80) NOT NULL DEFAULT 'Otros',
        descripcion TEXT,
        comprobante_url TEXT,
        registrado_por VARCHAR(150),
        creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✓ Tabla egresos verificada');

    console.log('Migración Parte 5 completada con éxito.');
  } catch (err) {
    console.error('Error en migración Parte 5:', err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

migrateParte5();
