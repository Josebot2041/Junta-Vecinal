const pool = require('../config/db');

class EgresoService {
  async getAll({ periodo, categoria } = {}) {
    let query = `
      SELECT id, concepto, monto, TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha,
             categoria, descripcion, comprobante_url, registrado_por, creado_en
      FROM egresos
      WHERE 1=1
    `;
    const params = [];

    if (periodo && periodo !== 'todos') {
      if (periodo.length === 4) {
        params.push(periodo);
        query += ` AND TO_CHAR(fecha, 'YYYY') = $${params.length}`;
      } else if (periodo.length === 7) {
        params.push(periodo);
        query += ` AND TO_CHAR(fecha, 'YYYY-MM') = $${params.length}`;
      }
    }

    if (categoria && categoria !== 'Todas') {
      params.push(categoria);
      query += ` AND categoria = $${params.length}`;
    }

    query += ` ORDER BY fecha DESC, id DESC`;
    const { rows } = await pool.query(query, params);
    return rows;
  }

  async getResumenGeneral() {
    const ingresosRes = await pool.query(
      `SELECT COALESCE(SUM(monto), 0)::numeric(12,2) AS total_ingresos
       FROM pagos
       WHERE LOWER(estado) = 'pagado'`
    );
    const egresosRes = await pool.query(
      `SELECT COALESCE(SUM(monto), 0)::numeric(12,2) AS total_egresos,
              COUNT(*)::int AS total_comprobantes
       FROM egresos`
    );

    const totalIngresos = Number(ingresosRes.rows[0]?.total_ingresos || 0);
    const totalEgresos = Number(egresosRes.rows[0]?.total_egresos || 0);
    const totalComprobantes = egresosRes.rows[0]?.total_comprobantes || 0;

    return {
      totalIngresos,
      totalEgresos,
      saldoDisponible: totalIngresos - totalEgresos,
      totalComprobantes,
    };
  }

  // Resumen transparente para vecinos (sin datos personales de otros vecinos)
  async getRendicionCuentas(periodo) {
    const targetPeriodo = periodo && periodo !== 'todos' ? periodo : null;

    let ingQuery = `
      SELECT COALESCE(SUM(monto), 0)::numeric(12,2) AS total
      FROM pagos
      WHERE LOWER(estado) = 'pagado'
    `;
    let egrQuery = `
      SELECT COALESCE(SUM(monto), 0)::numeric(12,2) AS total
      FROM egresos
      WHERE 1=1
    `;
    let detQuery = `
      SELECT id, concepto, categoria, monto, TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha,
             (comprobante_url IS NOT NULL) AS tiene_respaldo
      FROM egresos
      WHERE 1=1
    `;

    const params = [];
    if (targetPeriodo) {
      params.push(targetPeriodo);
      const format = targetPeriodo.length === 4 ? 'YYYY' : 'YYYY-MM';
      ingQuery += ` AND TO_CHAR(fecha, '${format}') = $1`;
      egrQuery += ` AND TO_CHAR(fecha, '${format}') = $1`;
      detQuery += ` AND TO_CHAR(fecha, '${format}') = $1`;
    }
    detQuery += ` ORDER BY fecha DESC, id DESC`;

    const [ingPeriodoRes, egrPeriodoRes, resumenGlobal, detRes, ingMesRes, egrMesRes] =
      await Promise.all([
        pool.query(ingQuery, params),
        pool.query(egrQuery, params),
        this.getResumenGeneral(),
        pool.query(detQuery, params),
        pool.query(`
          SELECT TO_CHAR(fecha, 'YYYY-MM') AS mes, COALESCE(SUM(monto), 0)::numeric(12,2) AS total
          FROM pagos
          WHERE LOWER(estado) = 'pagado' AND fecha IS NOT NULL
          GROUP BY TO_CHAR(fecha, 'YYYY-MM')
          ORDER BY mes DESC
          LIMIT 6
        `),
        pool.query(`
          SELECT TO_CHAR(fecha, 'YYYY-MM') AS mes, COALESCE(SUM(monto), 0)::numeric(12,2) AS total
          FROM egresos
          WHERE fecha IS NOT NULL
          GROUP BY TO_CHAR(fecha, 'YYYY-MM')
          ORDER BY mes DESC
          LIMIT 6
        `),
      ]);

    // Combinar comparativo mensual (últimos 5 meses con datos o meses recientes)
    const mesesSet = new Set([
      ...ingMesRes.rows.map((r) => r.mes),
      ...egrMesRes.rows.map((r) => r.mes),
    ]);
    const ingMap = Object.fromEntries(ingMesRes.rows.map((r) => [r.mes, Number(r.total)]));
    const egrMap = Object.fromEntries(egrMesRes.rows.map((r) => [r.mes, Number(r.total)]));

    const comparativoMensual = Array.from(mesesSet)
      .sort()
      .slice(-5)
      .map((mes) => ({
        mes,
        ingresos: ingMap[mes] || 0,
        egresos: egrMap[mes] || 0,
      }));

    return {
      ingresosPeriodo: Number(ingPeriodoRes.rows[0]?.total || 0),
      egresosPeriodo: Number(egrPeriodoRes.rows[0]?.total || 0),
      saldoActualJunta: resumenGlobal.saldoDisponible,
      comparativoMensual,
      egresosDetalle: detRes.rows,
    };
  }

  async create({ concepto, monto, fecha, categoria, descripcion, comprobante_url, registrado_por }) {
    const { rows } = await pool.query(
      `INSERT INTO egresos (concepto, monto, fecha, categoria, descripcion, comprobante_url, registrado_por)
       VALUES ($1, $2, COALESCE($3, CURRENT_DATE), $4, $5, $6, $7)
       RETURNING id, concepto, monto, TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha, categoria, descripcion, comprobante_url, registrado_por, creado_en`,
      [
        concepto,
        Number(monto),
        fecha || null,
        categoria || 'Otros',
        descripcion || '',
        comprobante_url || null,
        registrado_por || 'Directiva OTB',
      ]
    );
    return rows[0];
  }

  async update(id, { concepto, monto, fecha, categoria, descripcion, comprobante_url, registrado_por }) {
    const { rows } = await pool.query(
      `UPDATE egresos
       SET concepto = COALESCE($1, concepto),
           monto = COALESCE($2, monto),
           fecha = COALESCE($3, fecha),
           categoria = COALESCE($4, categoria),
           descripcion = COALESCE($5, descripcion),
           comprobante_url = COALESCE($6, comprobante_url),
           registrado_por = COALESCE($7, registrado_por)
       WHERE id = $8
       RETURNING id, concepto, monto, TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha, categoria, descripcion, comprobante_url, registrado_por, creado_en`,
      [
        concepto,
        monto !== undefined ? Number(monto) : null,
        fecha || null,
        categoria,
        descripcion,
        comprobante_url,
        registrado_por,
        id,
      ]
    );
    return rows[0] || null;
  }

  async delete(id) {
    const { rows } = await pool.query('DELETE FROM egresos WHERE id = $1 RETURNING *', [id]);
    return rows[0] || null;
  }
}

module.exports = new EgresoService();
