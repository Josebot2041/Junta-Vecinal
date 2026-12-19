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

async function check() {
  const uCols = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'usuarios'");
  console.log('USUARIOS COLUMNS:', uCols.rows);
  const uRows = await pool.query("SELECT * FROM usuarios");
  console.log('USUARIOS ROWS:', uRows.rows);
  await pool.end();
}
check();
