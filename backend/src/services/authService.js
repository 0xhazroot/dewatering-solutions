import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import userModel from '../models/userModel.js';

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('FATAL: La variable de entorno JWT_SECRET no está configurada.');
}

const loginAttempts = new Map();
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

function createHttpError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

class AuthService {
  async register(data) {
    const { email, password, full_name, phone, company, position } = data;

    if (!email || !password || !full_name) {
      throw createHttpError('Email, password y nombre completo son obligatorios.', 400);
    }

    // Registro público exclusivo para clientes B2B (requiere aprobación administrativa)
    const targetRole = 'CLIENT';

    if (!PASSWORD_REGEX.test(password)) {
      throw createHttpError('La contraseña debe tener mínimo 8 caracteres, 1 mayúscula, 1 número y 1 carácter especial.', 400);
    }

    const existingUser = await userModel.findByEmail(email);
    if (existingUser) {
      throw createHttpError('El correo electrónico ya está registrado.', 409);
    }

    const password_hash = await bcrypt.hash(password, 12);

    const newUser = await userModel.create({
      email,
      password_hash,
      full_name,
      phone,
      company,
      position,
      role: targetRole,
      is_active: false
    });

    return newUser;
  }

  async login(email, password) {
    const attemptKey = email.toLowerCase().trim();
    const record = loginAttempts.get(attemptKey);

    if (record && record.count >= MAX_LOGIN_ATTEMPTS) {
      const timeSinceLock = Date.now() - record.lockedAt;
      if (timeSinceLock < LOCKOUT_DURATION_MS) {
        const minutesLeft = Math.ceil((LOCKOUT_DURATION_MS - timeSinceLock) / 60000);
        throw createHttpError(`Cuenta bloqueada por ${minutesLeft} minuto(s). Demasiados intentos fallidos.`, 429);
      } else {
        loginAttempts.delete(attemptKey);
      }
    }

    const user = await userModel.findByEmail(attemptKey);
    if (!user) {
      this._registerFailedAttempt(attemptKey);
      throw createHttpError('Credenciales inválidas.', 401);
    }

    if (!user.is_active) {
      if (user.role === 'CLIENT') {
        throw createHttpError('Su solicitud de cuenta está en proceso de validación por nuestro equipo comercial.', 403);
      }
      throw createHttpError('Su cuenta corporativa ha sido desactivada por el administrador.', 403);
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      this._registerFailedAttempt(attemptKey);
      throw createHttpError('Credenciales inválidas.', 401);
    }

    loginAttempts.delete(attemptKey);

    if (user.mfa_enabled) {
      // Emitir token firmado temporal de pre-autenticación (5 minutos) para impedir bypass de contraseña
      const mfaToken = jwt.sign(
        { purpose: 'MFA_PREAUTH', userId: user.id, email: user.email },
        JWT_SECRET,
        { expiresIn: '5m' }
      );
      return { mfaRequired: true, userId: user.id, email: user.email, mfaToken };
    }

    const payload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      mfa_enabled: Boolean(user.mfa_enabled)
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });

    const userProfile = {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      phone: user.phone,
      company: user.company,
      position: user.position,
      role: user.role,
      avatar_url: user.avatar_url,
      mfa_enabled: Boolean(user.mfa_enabled)
    };

    return { token, user: userProfile };
  }

  async changeOwnPassword(userId, currentPassword, newPassword) {
    if (!currentPassword || !newPassword) {
      throw createHttpError('Debe ingresar su contraseña actual y la nueva contraseña.', 400);
    }
    if (!PASSWORD_REGEX.test(newPassword)) {
      throw createHttpError('La nueva contraseña debe tener mínimo 8 caracteres, 1 mayúscula, 1 número y 1 carácter especial.', 400);
    }
    const profile = await userModel.findById(userId);
    if (!profile) throw createHttpError('Usuario no encontrado.', 404);
    const fullUser = await userModel.findByEmail(profile.email);
    const valid = await bcrypt.compare(currentPassword, fullUser.password_hash);
    if (!valid) {
      throw createHttpError('La contraseña actual es incorrecta.', 401);
    }
    const hash = await bcrypt.hash(newPassword, 12);
    await userModel.updatePassword(userId, hash);
    return true;
  }

  _registerFailedAttempt(key) {
    const record = loginAttempts.get(key) || { count: 0, lockedAt: null };
    record.count += 1;
    if (record.count >= MAX_LOGIN_ATTEMPTS) {
      record.lockedAt = Date.now();
    }
    loginAttempts.set(key, record);
  }
}

export default new AuthService();
