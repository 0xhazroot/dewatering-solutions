/**
 * Middleware Global de Manejo de Errores — Dewatering Solutions
 */
const errorHandler = (err, req, res, _next) => {
  console.error('[Dewatering] ❌ Error:', err.message || err);

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ error: 'Su sesión ha expirado. Inicie sesión nuevamente.' });
  }
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ error: 'Token de autenticación inválido.' });
  }

  // Errores PostgreSQL conocidos
  if (err.code === '23505') return res.status(409).json({ error: 'El registro ya existe (violación UNIQUE).' });
  if (err.code === '23503') return res.status(409).json({ error: 'No se puede eliminar o modificar por dependencias activas.' });
  if (err.code === '23502') return res.status(400).json({ error: 'Falta un campo obligatorio.' });
  if (err.code === '22P02') return res.status(400).json({ error: 'Formato de identificador o parámetro inválido.' });

  if (err.name === 'ValidationError') return res.status(400).json({ error: err.message });

  const statusCode = err.statusCode || 500;
  const isProd = process.env.NODE_ENV === 'production';
  const message = statusCode === 503 ? 'Servicio temporalmente no disponible.' : statusCode >= 500 && isProd
    ? 'Error interno del servidor.'
    : (err.message || 'Error interno del servidor.');

  res.status(statusCode).json({ error: message });
};

export default errorHandler;
