const { pool } = require('../config/db');
const { syncSaldoEstado } = require('./vecino.service');

// ── Registrar nuevo pago ──────────────────────────────────────────────────────
const crear = async (data) => {
  const { vecino_id, concepto, monto, estado, fecha, comprobante_url } = data;
  const query = `
    INSERT INTO pagos (vecino_id, concepto, monto, estado, fecha, comprobante_url) 
    VALUES ($1, $2, $3, $4, COALESCE($5, CURRENT_TIMESTAMP), $6) 
    RETURNING *;
  `;
  const values = [vecino_id, concepto, monto, estado || 'Pendiente', fecha, comprobante_url || null];
  const result = await pool.query(query, values);
  // Sincronizar saldo/estado_cuenta del vecino
  await syncSaldoEstado(vecino_id);
  return result.rows[0];
};

// ── Listar todos los pagos ────────────────────────────────────────────────────
const obtenerTodos = async () => {
  const query = `
    SELECT p.*, v.nombre AS vecino_nombre, v.manzano, v.lote 
    FROM pagos p
    JOIN vecinos v ON p.vecino_id = v.id
    ORDER BY p.id DESC;
  `;
  const result = await pool.query(query);
  return result.rows;
};

// ── Marcar pago pendiente como cobrado (PATCH) ───────────────────────────────
const cobrarPago = async (id) => {
  const result = await pool.query(
    `UPDATE pagos
     SET estado = 'Pagado',
         motivo_rechazo = NULL,
         fecha = CURRENT_TIMESTAMP
     WHERE id = $1
     RETURNING *`,
    [id]
  );
  const pago = result.rows[0];
  if (pago) await syncSaldoEstado(pago.vecino_id);
  return pago || null;
};

// ── Rechazar comprobante de pago (PATCH) ──────────────────────────────────────
const rechazarPago = async (id, motivoRechazo) => {
  const result = await pool.query(
    `UPDATE pagos
     SET estado = 'Rechazado',
         motivo_rechazo = $1
     WHERE id = $2
     RETURNING *`,
    [motivoRechazo ? String(motivoRechazo).trim() : 'Comprobante rechazado por tesorería', id]
  );
  const pago = result.rows[0];
  if (pago) await syncSaldoEstado(pago.vecino_id);
  return pago || null;
};

// ── Adjuntar comprobante a una deuda pendiente existente (Vecino) ─────────────
const adjuntarComprobante = async (id, vecinoId, comprobanteUrl) => {
  const result = await pool.query(
    `UPDATE pagos
     SET comprobante_url = $1,
         estado = 'Pendiente',
         motivo_rechazo = NULL
     WHERE id = $2 AND vecino_id = $3 AND LOWER(estado) <> 'pagado'
     RETURNING *`,
    [comprobanteUrl, id, vecinoId]
  );
  const pago = result.rows[0];
  if (pago) await syncSaldoEstado(pago.vecino_id);
  return pago || null;
};

// ── Eliminar / anular pago ────────────────────────────────────────────────────
const eliminarPago = async (id) => {
  const result = await pool.query(
    'DELETE FROM pagos WHERE id = $1 RETURNING *',
    [id]
  );
  const pago = result.rows[0];
  if (pago) await syncSaldoEstado(pago.vecino_id);
  return pago || null;
};

// ── Configuración de QR y datos bancarios de la OTB ───────────────────────────
const getConfigQr = async () => {
  const { rows } = await pool.query(
    'SELECT id, banco, numero_cuenta, titular, nit, qr_imagen_url, instrucciones, actualizado_en FROM configuracion_pagos WHERE id = 1 LIMIT 1'
  );
  return rows[0] || {
    id: 1,
    banco: 'Banco Unión S.A.',
    numero_cuenta: '10000034892144',
    titular: 'OTB Villa Calama',
    nit: '349182029',
    qr_imagen_url: null,
    instrucciones: 'Indicar Manzano, Lote y Nombre del vecino en la glosa.',
  };
};

const updateConfigQr = async ({ banco, numero_cuenta, titular, nit, qr_imagen_url, instrucciones }) => {
  const { rows } = await pool.query(
    `INSERT INTO configuracion_pagos (id, banco, numero_cuenta, titular, nit, qr_imagen_url, instrucciones, actualizado_en)
     VALUES (1, $1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
     ON CONFLICT (id)
     DO UPDATE SET
       banco = EXCLUDED.banco,
       numero_cuenta = EXCLUDED.numero_cuenta,
       titular = EXCLUDED.titular,
       nit = EXCLUDED.nit,
       qr_imagen_url = EXCLUDED.qr_imagen_url,
       instrucciones = EXCLUDED.instrucciones,
       actualizado_en = CURRENT_TIMESTAMP
     RETURNING *`,
    [
      banco || 'Banco Unión S.A.',
      numero_cuenta || '',
      titular || 'OTB Villa Calama',
      nit || '',
      qr_imagen_url || null,
      instrucciones || '',
    ]
  );
  return rows[0];
};

module.exports = {
  crear,
  obtenerTodos,
  cobrarPago,
  rechazarPago,
  adjuntarComprobante,
  eliminarPago,
  getConfigQr,
  updateConfigQr,
};
