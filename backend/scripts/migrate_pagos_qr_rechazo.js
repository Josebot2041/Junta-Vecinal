const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { pool } = require('../src/config/db');

async function migrate() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Agregar motivo_rechazo a pagos
    await client.query(`
      ALTER TABLE pagos
      ADD COLUMN IF NOT EXISTS motivo_rechazo TEXT;
    `);

    // 2. Crear tabla configuracion_pagos para QR y cuenta bancaria de la OTB
    await client.query(`
      CREATE TABLE IF NOT EXISTS configuracion_pagos (
        id INT PRIMARY KEY DEFAULT 1,
        banco VARCHAR(120) NOT NULL DEFAULT 'Banco Unión S.A.',
        numero_cuenta VARCHAR(80) NOT NULL DEFAULT '10000034892144',
        titular VARCHAR(150) NOT NULL DEFAULT 'OTB Villa Calama',
        nit VARCHAR(50) NOT NULL DEFAULT '349182029',
        qr_imagen_url TEXT,
        instrucciones TEXT DEFAULT 'Indicar Manzano, Lote y Nombre del vecino en la glosa.',
        actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      INSERT INTO configuracion_pagos (id, banco, numero_cuenta, titular, nit)
      VALUES (1, 'Banco Unión S.A.', '10000034892144', 'OTB Villa Calama', '349182029')
      ON CONFLICT (id) DO NOTHING;
    `);

    await client.query('COMMIT');
    console.log('Migración de configuración QR y rechazo de pagos completada correctamente.');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error en migración de pagos QR:', error);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
