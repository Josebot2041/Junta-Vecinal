const pool = require('../config/db');

class EstatutoService {
  // ── Tipos de Cuota ────────────────────────────────────────────────────────
  async getCuotas() {
    const { rows } = await pool.query(
      'SELECT * FROM tipos_cuota ORDER BY id ASC'
    );
    return rows;
  }

  async createCuota({ tipo, descripcion, monto, periodicidad, estado }) {
    const { rows } = await pool.query(
      `INSERT INTO tipos_cuota (tipo, descripcion, monto, periodicidad, estado)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        tipo,
        descripcion || '',
        Number(monto),
        periodicidad || 'Mensual',
        estado || 'Activa',
      ]
    );
    return rows[0];
  }

  async updateCuota(id, { tipo, descripcion, monto, periodicidad, estado }) {
    const { rows } = await pool.query(
      `UPDATE tipos_cuota
       SET tipo = COALESCE($1, tipo),
           descripcion = COALESCE($2, descripcion),
           monto = COALESCE($3, monto),
           periodicidad = COALESCE($4, periodicidad),
           estado = COALESCE($5, estado)
       WHERE id = $6
       RETURNING *`,
      [tipo, descripcion, monto !== undefined ? Number(monto) : null, periodicidad, estado, id]
    );
    return rows[0] || null;
  }

  async deleteCuota(id) {
    const { rows } = await pool.query(
      'DELETE FROM tipos_cuota WHERE id = $1 RETURNING *',
      [id]
    );
    return rows[0] || null;
  }

  // ── Tipos de Multa ────────────────────────────────────────────────────────
  async getMultas() {
    const { rows } = await pool.query(
      'SELECT * FROM tipos_multa ORDER BY id ASC'
    );
    return rows;
  }

  async getMultaActivaPorCausal(codigo, keyword) {
    const { rows } = await pool.query(
      `SELECT * FROM tipos_multa
       WHERE estado = 'Activa'
         AND (codigo = $1 OR LOWER(causal) LIKE $2)
       ORDER BY id ASC
       LIMIT 1`,
      [codigo, `%${keyword.toLowerCase()}%`]
    );
    return rows[0] || null;
  }

  async createMulta({ causal, codigo, monto, descripcion, estado }) {
    const { rows } = await pool.query(
      `INSERT INTO tipos_multa (causal, codigo, monto, descripcion, estado)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        causal,
        codigo || null,
        Number(monto),
        descripcion || '',
        estado || 'Activa',
      ]
    );
    return rows[0];
  }

  async updateMulta(id, { causal, codigo, monto, descripcion, estado }) {
    const { rows } = await pool.query(
      `UPDATE tipos_multa
       SET causal = COALESCE($1, causal),
           codigo = COALESCE($2, codigo),
           monto = COALESCE($3, monto),
           descripcion = COALESCE($4, descripcion),
           estado = COALESCE($5, estado)
       WHERE id = $6
       RETURNING *`,
      [causal, codigo, monto !== undefined ? Number(monto) : null, descripcion, estado, id]
    );
    return rows[0] || null;
  }

  async deleteMulta(id) {
    const { rows } = await pool.query(
      'DELETE FROM tipos_multa WHERE id = $1 RETURNING *',
      [id]
    );
    return rows[0] || null;
  }
}

module.exports = new EstatutoService();
