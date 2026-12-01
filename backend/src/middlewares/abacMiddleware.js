/**
 * Middleware ABAC (Attribute-Based Access Control) — Dewatering Solutions
 * Complementa RBAC validando aislamiento multi-tenant (B2B minero) y políticas por atributo de campo.
 */
import userModel from '../models/userModel.js';

/**
 * Aislamiento Multi-Tenant para rol CLIENT:
 * Adjunta req.clientScope = { userId, email, company } para que los controladores
 * filtren estrictamente proyectos, cotizaciones y documentos pertenecientes a esa minera.
 */
export const enforceClientIsolation = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Usuario no autenticado para evaluación ABAC.' });
    }

    if (req.user.role === 'CLIENT') {
      const dbUser = await userModel.findById(req.user.userId);
      req.clientScope = {
        userId: req.user.userId,
        email: (dbUser?.email || req.user.email || '').toLowerCase(),
        company: dbUser?.company || null
      };
    }

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Restringe qué atributos del payload puede mutar un OPERATOR frente a un SUPER_ADMIN.
 */
export const enforceAttributePolicy = (restrictedFieldsForOperator = []) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Usuario no autenticado.' });
    }

    if (req.user.role === 'SUPER_ADMIN') {
      return next();
    }

    if (req.user.role === 'OPERATOR' && req.body && typeof req.body === 'object') {
      for (const field of restrictedFieldsForOperator) {
        if (req.body[field] !== undefined) {
          return res.status(403).json({
            error: `Política ABAC: El rol OPERATOR no está autorizado para modificar el atributo '${field}'.`
          });
        }
      }
    }

    next();
  };
};
