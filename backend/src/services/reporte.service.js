const pool = require('../config/db');

class ReporteService {
  async getAsistenciaYTareas({ desde, hasta, asambleaId, vecinoId } = {}) {
    // 1. Filtro de asistencias
    const asisParams = [];
    let asisWhere = 'WHERE 1=1';
    if (desde) {
      asisParams.push(desde);
      asisWhere += ` AND asm.fecha >= $${asisParams.length}::date`;
    }
    if (hasta) {
      asisParams.push(hasta);
      asisWhere += ` AND asm.fecha <= $${asisParams.length}::date`;
    }
    if (asambleaId) {
      asisParams.push(Number(asambleaId));
      asisWhere += ` AND a.asamblea_id = $${asisParams.length}`;
    }
    if (vecinoId) {
      asisParams.push(Number(vecinoId));
      asisWhere += ` AND a.vecino_id = $${asisParams.length}`;
    }

    const asisRes = await pool.query(
      `SELECT a.asamblea_id, asm.nombre AS asamblea_nombre, TO_CHAR(asm.fecha, 'YYYY-MM-DD') AS asamblea_fecha,
              a.vecino_id, a.estado
       FROM asistencias a
       JOIN asambleas asm ON asm.id = a.asamblea_id
       ${asisWhere}
       ORDER BY asm.fecha DESC`,
      asisParams
    );

    const registrosAsis = asisRes.rows;
    const totalAsis = registrosAsis.length;
    const presentes = registrosAsis.filter((r) => r.estado === 'present').length;
    const justificadas = registrosAsis.filter((r) => r.estado === 'justified').length;
    const sinJustificar = registrosAsis.filter((r) => r.estado === 'absent').length;
    const porcentajeAsistencia = totalAsis > 0 ? Math.round((presentes / totalAsis) * 100) : 0;

    // Agrupar por asamblea para gráfico de barras
    const asambleaMap = new Map();
    for (const r of registrosAsis) {
      if (!asambleaMap.has(r.asamblea_id)) {
        asambleaMap.set(r.asamblea_id, {
          asamblea_id: r.asamblea_id,
          nombre: r.asamblea_nombre,
          fecha: r.asamblea_fecha,
          presentes: 0,
          justificadas: 0,
          ausentes: 0,
          total: 0,
        });
      }
      const item = asambleaMap.get(r.asamblea_id);
      item.total += 1;
      if (r.estado === 'present') item.presentes += 1;
      else if (r.estado === 'justified') item.justificadas += 1;
      else item.ausentes += 1;
    }

    const porAsamblea = Array.from(asambleaMap.values())
      .map((a) => ({
        ...a,
        porcentaje: a.total > 0 ? Math.round((a.presentes / a.total) * 100) : 0,
      }))
      .slice(0, 6);

    // 2. Filtro de tareas y asignaciones
    const tarParams = [];
    let tarWhere = 'WHERE 1=1';
    if (desde) {
      tarParams.push(desde);
      tarWhere += ` AND t.fecha_limite >= $${tarParams.length}::date`;
    }
    if (hasta) {
      tarParams.push(hasta);
      tarWhere += ` AND t.fecha_limite <= $${tarParams.length}::date`;
    }
    if (asambleaId) {
      tarParams.push(Number(asambleaId));
      tarWhere += ` AND t.asamblea_id = $${tarParams.length}`;
    }
    if (vecinoId) {
      tarParams.push(Number(vecinoId));
      tarWhere += ` AND at.vecino_id = $${tarParams.length}`;
    }

    const tarRes = await pool.query(
      `SELECT at.vecino_id, v.nombre AS vecino_nombre, v.manzano, v.lote, at.estado
       FROM asignaciones_tarea at
       JOIN tareas t ON t.id = at.tarea_id
       JOIN vecinos v ON v.id = at.vecino_id
       ${tarWhere}
       ORDER BY v.nombre ASC`,
      tarParams
    );

    const asignaciones = tarRes.rows;
    const totalAsignaciones = asignaciones.length;
    const cumplidas = asignaciones.filter((r) => r.estado === 'Cumplida').length;
    const incumplidas = asignaciones.filter((r) => r.estado === 'Incumplida').length;
    const pendientes = asignaciones.filter((r) => r.estado === 'Pendiente').length;
    const porcentajeCumplidas =
      totalAsignaciones > 0 ? Math.round((cumplidas / totalAsignaciones) * 100) : 0;

    // Agrupar por vecino
    const vecinoMap = new Map();
    for (const r of asignaciones) {
      if (!vecinoMap.has(r.vecino_id)) {
        vecinoMap.set(r.vecino_id, {
          vecino_id: r.vecino_id,
          nombre: r.vecino_nombre,
          manzano: r.manzano,
          lote: r.lote,
          asignadas: 0,
          cumplidas: 0,
          incumplidas: 0,
          pendientes: 0,
        });
      }
      const item = vecinoMap.get(r.vecino_id);
      item.asignadas += 1;
      if (r.estado === 'Cumplida') item.cumplidas += 1;
      else if (r.estado === 'Incumplida') item.incumplidas += 1;
      else item.pendientes += 1;
    }

    return {
      asistencia: {
        totalRegistros: totalAsis,
        presentes,
        justificadas,
        sinJustificar,
        porcentajeAsistencia,
        porAsamblea,
      },
      tareas: {
        totalAsignaciones,
        cumplidas,
        incumplidas,
        pendientes,
        porcentajeCumplidas,
        porVecino: Array.from(vecinoMap.values()),
      },
    };
  }

  async getReporteFinanciero({ mes, desde, hasta } = {}) {
    const params = [];
    let pagoWhere = `WHERE LOWER(p.estado) = 'pagado'`;
    let egresoWhere = `WHERE 1=1`;

    if (mes) {
      params.push(mes);
      pagoWhere += ` AND TO_CHAR(p.fecha, 'YYYY-MM') = $${params.length}`;
      egresoWhere += ` AND TO_CHAR(e.fecha, 'YYYY-MM') = $${params.length}`;
    } else {
      if (desde) {
        params.push(desde);
        pagoWhere += ` AND p.fecha::date >= $${params.length}::date`;
        egresoWhere += ` AND e.fecha >= $${params.length}::date`;
      }
      if (hasta) {
        params.push(hasta);
        pagoWhere += ` AND p.fecha::date <= $${params.length}::date`;
        egresoWhere += ` AND e.fecha <= $${params.length}::date`;
      }
    }

    const [pagosRes, egresosRes, moraRes, ingMesRes, egrMesRes] = await Promise.all([
      pool.query(
        `SELECT p.id, TO_CHAR(p.fecha, 'YYYY-MM-DD') AS fecha, p.concepto, p.monto,
                v.nombre AS vecino_nombre, v.manzano, v.lote
         FROM pagos p
         LEFT JOIN vecinos v ON v.id = p.vecino_id
         ${pagoWhere}
         ORDER BY p.fecha ASC, p.id ASC`,
        params
      ),
      pool.query(
        `SELECT e.id, TO_CHAR(e.fecha, 'YYYY-MM-DD') AS fecha, e.concepto, e.monto, e.categoria
         FROM egresos e
         ${egresoWhere}
         ORDER BY e.fecha ASC, e.id ASC`,
        params
      ),
      pool.query(`
        SELECT
          COUNT(*)::int AS total_vecinos,
          COUNT(*) FILTER (WHERE saldo > 0 OR estado_cuenta = 'Con saldo pendiente')::int AS vecinos_mora
        FROM vecinos
        WHERE COALESCE(cargo, '') <> 'SuperAdmin'
      `),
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

    const ingresos = pagosRes.rows.reduce((acc, r) => acc + Number(r.monto || 0), 0);
    const egresos = egresosRes.rows.reduce((acc, r) => acc + Number(r.monto || 0), 0);
    const saldo = ingresos - egresos;

    const totalVecinos = moraRes.rows[0]?.total_vecinos || 0;
    const vecinosConMora = moraRes.rows[0]?.vecinos_mora || 0;
    const morosidad =
      totalVecinos > 0 ? Number(((vecinosConMora / totalVecinos) * 100).toFixed(1)) : 0;

    // Unificar movimientos cronológicamente para calcular saldo acumulado
    const rawMovs = [
      ...pagosRes.rows.map((p) => ({
        uid: `ing-${p.id}`,
        fecha: p.fecha || '',
        tipo: 'Ingreso',
        concepto: p.vecino_nombre
          ? `${p.concepto} - ${p.vecino_nombre}${p.manzano ? ` (Mz. ${p.manzano})` : ''}`
          : p.concepto,
        monto: Number(p.monto || 0),
        sortOrder: 0,
      })),
      ...egresosRes.rows.map((e) => ({
        uid: `egr-${e.id}`,
        fecha: e.fecha || '',
        tipo: 'Egreso',
        concepto: `${e.concepto}${e.categoria ? ` (${e.categoria})` : ''}`,
        monto: Number(e.monto || 0),
        sortOrder: 1,
      })),
    ].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.sortOrder - b.sortOrder);

    let acumulado = 0;
    const movimientosAsc = rawMovs.map((m) => {
      acumulado += m.tipo === 'Ingreso' ? m.monto : -m.monto;
      return { ...m, saldoAcumulado: acumulado };
    });

    // Evolución mensual (últimos 6 meses)
    const mesesSet = new Set([
      ...ingMesRes.rows.map((r) => r.mes),
      ...egrMesRes.rows.map((r) => r.mes),
    ]);
    const ingMap = Object.fromEntries(ingMesRes.rows.map((r) => [r.mes, Number(r.total)]));
    const egrMap = Object.fromEntries(egrMesRes.rows.map((r) => [r.mes, Number(r.total)]));

    const evolucionMensual = Array.from(mesesSet)
      .sort()
      .slice(-6)
      .map((m) => ({
        mes: m,
        ingresos: ingMap[m] || 0,
        egresos: egrMap[m] || 0,
      }));

    return {
      resumen: {
        ingresos,
        egresos,
        saldo,
        morosidad,
        vecinosConMora,
        totalVecinos,
      },
      evolucionMensual,
      movimientos: movimientosAsc.reverse(),
    };
  }
}

module.exports = new ReporteService();
