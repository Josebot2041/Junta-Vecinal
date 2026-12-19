const authService = require('../services/auth.service');

const login = async (req, res) => {
  try {
    const { ci, password } = req.body;

    if (!ci || !password) {
      return res.status(400).json({ 
        status: 'error', 
        message: 'El CI y la contraseña son requeridos' 
      });
    }

    const { user, token } = await authService.loginUser(ci, password);

    res.status(200).json({
      status: 'success',
      message: 'Inicio de sesión exitoso',
      data: { user, token }
    });
  } catch (error) {
    res.status(error.statusCode || 401).json({
      status: 'error',
      message: error.message || 'Error en la autenticación'
    });
  }
};

const register = async (req, res) => {
  try {
    const { ci, nombre, password, manzano, lote } = req.body;

    if (!ci || !nombre || !password || !manzano || !lote) {
      return res.status(400).json({
        status: 'error',
        message: 'El CI, nombre, manzano, lote y contraseña son requeridos'
      });
    }

    const result = await authService.registerVecino(req.body);

    res.status(201).json({
      status: 'success',
      message: 'Solicitud recibida. La directiva la revisará.',
      data: result
    });
  } catch (error) {
    res.status(error.statusCode || 400).json({
      status: 'error',
      message: error.message || 'Error al registrar la solicitud'
    });
  }
};

module.exports = { login, register };
