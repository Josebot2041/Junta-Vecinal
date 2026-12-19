const jwt = require('jsonwebtoken');
const { query } = require('../config/db');

/**
 * Verifica el token JWT enviado en el header Authorization: Bearer <token>.
 */
const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      status: 'error',
      message: 'Acceso no autorizado: token requerido',
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      status: 'error',
      message: 'Acceso no autorizado: token vacío',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    return next();
  } catch (error) {
    return res.status(401).json({
      status: 'error',
      message: 'Token inválido o expirado',
    });
  }
};

/**
 * Restringe el acceso únicamente a usuarios con rol administrador.
 */
const requireAdmin = (req, res, next) => {
  const rol = (req.user?.rol || '').toLowerCase();
  if (rol !== 'admin' && rol !== 'administrador') {
    return res.status(403).json({
      status: 'error',
      message: 'Acceso denegado: se requiere rol administrador',
    });
  }
  return next();
};

/**
 * Valida permisos granulares (ver, crear, editar, eliminar) según el cargo de la directiva.
 */
const requirePermission = (modulo, accion) => async (req, res, next) => {
  const rol = (req.user?.rol || '').toLowerCase();
  if (rol !== 'admin' && rol !== 'administrador') {
    return res.status(403).json({
      status: 'error',
      message: 'Acceso denegado: se requiere rol administrador',
    });
  }

  const cargo = req.user?.cargo || null;
  if (cargo === 'SuperAdmin') {
    return next();
  }
  if (!cargo) {
    return res.status(403).json({
      status: 'error',
      message: 'Acceso denegado: no tienes un cargo asignado en la directiva',
    });
  }

  const validActions = ['ver', 'crear', 'editar', 'eliminar'];
  if (!validActions.includes(accion)) {
    return next();
  }

  try {
    const { rows } = await query(
      `SELECT ver, crear, editar, eliminar
       FROM permisos
       WHERE rol_cargo = $1 AND modulo = $2
       LIMIT 1`,
      [cargo, modulo]
    );
    if (rows.length === 0) {
      return next();
    }
    if (!rows[0][accion]) {
      return res.status(403).json({
        status: 'error',
        message: `El cargo "${cargo}" no tiene permiso para ${accion} en ${modulo}`,
      });
    }
    return next();
  } catch (err) {
    console.error('Error al verificar permiso granular:', err);
    return next();
  }
};

const requirePresidente = (req, res, next) => {
  const rol = (req.user?.rol || '').toLowerCase();
  if (rol !== 'admin' && rol !== 'administrador') {
    return res.status(403).json({
      status: 'error',
      message: 'Acceso denegado: se requiere rol administrador',
    });
  }
  if (req.user?.cargo !== 'Presidente' && req.user?.cargo !== 'SuperAdmin') {
    return res.status(403).json({
      status: 'error',
      message: 'Acceso denegado: solo el SuperAdmin o el Presidente pueden gestionar cargos y permisos',
    });
  }
  return next();
};

module.exports = { verifyToken, requireAdmin, requirePresidente, requirePermission };
