const { query } = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const loginUser = async (ci, password) => {
  // 1. Buscar en la tabla unificada vecinos por CI
  const result = await query('SELECT * FROM vecinos WHERE ci = $1 LIMIT 1', [ci]);
  const user = result.rows[0];

  if (!user) {
    const solRes = await query(
      `SELECT estado, motivo_rechazo
       FROM solicitudes_registro
       WHERE ci = $1
       ORDER BY creado_en DESC
       LIMIT 1`,
      [ci]
    );
    if (solRes.rows.length > 0) {
      const sol = solRes.rows[0];
      if (sol.estado === 'Pendiente') {
        const err = new Error('Tu solicitud está en revisión por la directiva');
        err.statusCode = 403;
        throw err;
      }
      if (sol.estado === 'Rechazada') {
        const err = new Error(
          sol.motivo_rechazo
            ? `Tu solicitud fue rechazada: ${sol.motivo_rechazo}`
            : 'Tu solicitud de registro fue rechazada por la directiva'
        );
        err.statusCode = 403;
        throw err;
      }
    }
    const err = new Error('Credenciales inválidas');
    err.statusCode = 401;
    throw err;
  }

  if (user.activo === false) {
    const err = new Error('Tu cuenta está desactivada');
    err.statusCode = 403;
    throw err;
  }

  // 2. Verificar contraseña (solo bcrypt, sin respaldo en texto plano)
  if (!user.password || (!user.password.startsWith('$2a$') && !user.password.startsWith('$2b$'))) {
    const err = new Error('Credenciales inválidas');
    err.statusCode = 401;
    throw err;
  }
  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) {
    const err = new Error('Credenciales inválidas');
    err.statusCode = 401;
    throw err;
  }

  // 3. Generar token JWT (incluye cargo para administradores)
  const cargo = (user.rol || '').toLowerCase() === 'vecino'
    ? null
    : (user.cargo || null);

  const token = jwt.sign(
    { id: user.id, ci: user.ci, rol: user.rol, cargo },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  );

  // Excluir la contraseña de la respuesta
  const { password: _, ...userWithoutPassword } = user;

  return {
    user: {
      ...userWithoutPassword,
      cargo,
      vecino_id: user.id,
      manzano: user.manzano || null,
      lote: user.lote || null,
      estado_cuenta: user.estado_cuenta || 'Al día',
      saldo: user.saldo || '0.00'
    },
    token
  };
};

const registerVecino = async (data) => {
  const { ci, nombre, password, telefono, manzano, lote } = data;

  if (!ci || !nombre || !password || !manzano || !lote) {
    const err = new Error('CI, nombre, manzano, lote y contraseña son obligatorios');
    err.statusCode = 400;
    throw err;
  }

  const cleanCi = String(ci).trim();

  // 1. Verificar si ya existe una cuenta activa (con contraseña) para ese CI
  const existingUser = await query('SELECT id, password FROM vecinos WHERE ci = $1 LIMIT 1', [cleanCi]);
  if (existingUser.rows.length > 0 && existingUser.rows[0].password) {
    const err = new Error('Ya existe una cuenta de usuario con este CI');
    err.statusCode = 409;
    throw err;
  }

  // 2. Verificar si ya existe una solicitud pendiente para ese CI
  const existingSolicitud = await query(
    `SELECT id FROM solicitudes_registro WHERE ci = $1 AND estado = 'Pendiente' LIMIT 1`,
    [cleanCi]
  );
  if (existingSolicitud.rows.length > 0) {
    const err = new Error('Ya existe una solicitud pendiente para esta cédula');
    err.statusCode = 409;
    throw err;
  }

  // 3. Hashear contraseña
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  // 4. Registrar solicitud pendiente (no crea ni modifica vecinos ni usuarios)
  const solRes = await query(
    `INSERT INTO solicitudes_registro (nombre, ci, telefono, manzano, lote, password_hash, estado)
     VALUES ($1, $2, $3, $4, $5, $6, 'Pendiente')
     RETURNING id, nombre, ci, telefono, manzano, lote, estado, creado_en`,
    [String(nombre).trim(), cleanCi, telefono ? String(telefono).trim() : null, String(manzano).trim(), String(lote).trim(), hashedPassword]
  );

  return { solicitud: solRes.rows[0] };
};

module.exports = { loginUser, registerVecino };
