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

async function migrateParte7() {
  try {
    // 1. Agregar campo cargo a usuarios
    await pool.query(`
      ALTER TABLE usuarios
      ADD COLUMN IF NOT EXISTS cargo VARCHAR(60);
    `);
    await pool.query(`
      UPDATE usuarios
      SET cargo = 'Presidente'
      WHERE LOWER(rol) IN ('admin', 'administrador') AND cargo IS NULL;
    `);
    console.log('✓ Columna cargo verificada en usuarios');

    // 2. Tabla directiva (asignación de vecinos a cargos)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS directiva (
        id SERIAL PRIMARY KEY,
        cargo VARCHAR(60) UNIQUE NOT NULL,
        descripcion_rol VARCHAR(120),
        vecino_id INT REFERENCES vecinos(id) ON DELETE SET NULL,
        fecha_inicio DATE DEFAULT CURRENT_DATE,
        actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✓ Tabla directiva verificada');

    // 3. Tabla permisos (matriz rol_cargo x modulo)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS permisos (
        id SERIAL PRIMARY KEY,
        rol_cargo VARCHAR(60) NOT NULL,
        modulo VARCHAR(60) NOT NULL,
        ver BOOLEAN NOT NULL DEFAULT FALSE,
        crear BOOLEAN NOT NULL DEFAULT FALSE,
        editar BOOLEAN NOT NULL DEFAULT FALSE,
        eliminar BOOLEAN NOT NULL DEFAULT FALSE,
        UNIQUE(rol_cargo, modulo)
      );
    `);
    console.log('✓ Tabla permisos verificada');

    // 4. Seed inicial directiva
    const dirCount = await pool.query('SELECT COUNT(*)::int AS total FROM directiva');
    if (dirCount.rows[0].total === 0) {
      await pool.query(`
        INSERT INTO directiva (cargo, descripcion_rol, fecha_inicio)
        VALUES
          ('Presidente', 'Representante legal', CURRENT_DATE),
          ('Secretario de actas', 'Registro y archivo', CURRENT_DATE),
          ('Tesorero', 'Finanzas y cuotas', CURRENT_DATE),
          ('Vocales', 'Apoyo y coordinación', CURRENT_DATE);
      `);
      console.log('✓ Cargos iniciales de directiva insertados');
    }

    // 5. Seed inicial matriz de permisos
    const permCount = await pool.query('SELECT COUNT(*)::int AS total FROM permisos');
    if (permCount.rows[0].total === 0) {
      const seed = [
        // [modulo, Presidente[v,c,e,d], Secretario[v,c,e,d], Tesorero[v,c,e,d], Vocales[v,c,e,d]]
        ['Vecinos',     [1,1,1,1], [1,1,1,0], [1,0,0,0], [1,0,0,0]],
        ['Asambleas',   [1,1,1,1], [1,1,1,1], [1,0,0,0], [1,0,0,0]],
        ['Asistencia',  [1,1,1,1], [1,1,1,1], [1,0,0,0], [1,1,0,0]],
        ['Pagos',       [1,1,1,1], [1,0,0,0], [1,1,1,1], [1,0,0,0]],
        ['Egresos',     [1,1,1,1], [1,0,0,0], [1,1,1,1], [1,0,0,0]],
        ['Tareas',      [1,1,1,1], [1,1,1,0], [1,1,0,0], [1,1,1,0]],
        ['Comunicados', [1,1,1,1], [1,1,1,1], [1,0,0,0], [1,1,0,0]],
        ['Reportes',    [1,1,0,0], [1,1,0,0], [1,1,0,0], [1,0,0,0]],
      ];
      const cargos = ['Presidente', 'Secretario de actas', 'Tesorero', 'Vocales'];

      for (const [modulo, ...matrices] of seed) {
        for (let i = 0; i < cargos.length; i++) {
          const [v, c, e, d] = matrices[i];
          await pool.query(
            `INSERT INTO permisos (rol_cargo, modulo, ver, crear, editar, eliminar)
             VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT (rol_cargo, modulo) DO NOTHING`,
            [cargos[i], modulo, Boolean(v), Boolean(c), Boolean(e), Boolean(d)]
          );
        }
      }
      console.log('✓ Matriz inicial de permisos insertada');
    }

    console.log('Migración Parte 7 completada con éxito.');
  } catch (err) {
    console.error('Error en migración Parte 7:', err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

migrateParte7();
