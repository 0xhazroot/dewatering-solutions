import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import userModel from '../models/userModel.js';
import jwt from 'jsonwebtoken';
import auditService from '../services/auditService.js';

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('FATAL: La variable de entorno JWT_SECRET no está configurada.');
}

const mfaAttempts = new Map();
const MAX_MFA_ATTEMPTS = 5;

export const setupMfa = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const user = await userModel.findById(userId);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });

    const secret = speakeasy.generateSecret({
      name: `Dewatering Solutions (${user.email})`
    });

    await userModel.update(userId, { mfa_secret: secret.base32 });
    const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url);

    res.json({ qrCode: qrCodeUrl, secret: secret.base32 });
  } catch (error) {
    next(error);
  }
};

export const verifySetupMfa = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const { token } = req.body;

    const secret = await userModel.getMfaSecret(userId);
    if (!secret) {
      return res.status(400).json({ error: 'MFA no está configurado.' });
    }

    const verified = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token: String(token || '').trim(),
      window: 1
    });

    if (verified) {
      await userModel.update(userId, { mfa_enabled: true });
      await auditService.log(req, 'MFA_ENABLED', 'USER', userId, null, { action: 'MFA Setup Complete' });
      res.json({ message: 'MFA activado exitosamente.' });
    } else {
      res.status(400).json({ error: 'Código incorrecto. Intente de nuevo.' });
    }
  } catch (error) {
    next(error);
  }
};

export const disableMfa = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const { token } = req.body || {};

    if (token) {
      const secret = await userModel.getMfaSecret(userId);
      if (secret) {
        const valid = speakeasy.totp.verify({ secret, encoding: 'base32', token: String(token).trim(), window: 1 });
        if (!valid) {
          return res.status(400).json({ error: 'Código MFA inválido para desactivar 2FA.' });
        }
      }
    }

    await userModel.update(userId, { mfa_enabled: false, mfa_secret: null });
    await auditService.log(req, 'MFA_DISABLED', 'USER', userId, null, { action: 'MFA Disabled' });
    res.json({ message: 'MFA desactivado exitosamente.' });
  } catch (error) {
    next(error);
  }
};

export const loginMfa = async (req, res, next) => {
  try {
    const { userId: bodyUserId, token, mfaToken } = req.body;

    if (!token || (!mfaToken && !bodyUserId)) {
      return res.status(400).json({ error: 'Token MFA y credenciales de pre-autenticación son obligatorios.' });
    }

    let verifiedUserId = bodyUserId;
    if (mfaToken) {
      try {
        const preAuth = jwt.verify(mfaToken, JWT_SECRET);
        if (preAuth.purpose !== 'MFA_PREAUTH') {
          return res.status(401).json({ error: 'Sesión pre-MFA inválida.', forceRelogin: true });
        }
        verifiedUserId = preAuth.userId;
      } catch (_) {
        return res.status(401).json({ error: 'La ventana de verificación MFA expiró. Inicie sesión nuevamente.', forceRelogin: true });
      }
    } else {
      return res.status(401).json({ error: 'Se requiere validación previa de contraseña.', forceRelogin: true });
    }

    const attempts = mfaAttempts.get(verifiedUserId) || 0;
    if (attempts >= MAX_MFA_ATTEMPTS) {
      mfaAttempts.delete(verifiedUserId);
      return res.status(429).json({
        error: 'Demasiados intentos MFA fallidos. Vuelva a iniciar sesión.',
        forceRelogin: true
      });
    }

    const user = await userModel.findById(verifiedUserId);
    if (!user || !user.is_active || !user.mfa_enabled) {
      return res.status(400).json({ error: 'Acceso denegado o MFA no activo.', forceRelogin: true });
    }

    const secret = await userModel.getMfaSecret(verifiedUserId);
    const verified = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token: String(token).trim(),
      window: 1
    });

    if (verified) {
      mfaAttempts.delete(verifiedUserId);
      const payload = {
        userId: user.id,
        email: user.email,
        role: user.role,
        mfa_enabled: Boolean(user.mfa_enabled)
      };

      const jwtToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });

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

      await auditService.log(req, 'LOGIN_MFA', 'USER', user.id, null, { email: user.email });
      res.json({ message: 'Login exitoso con MFA.', token: jwtToken, user: userProfile });
    } else {
      mfaAttempts.set(verifiedUserId, attempts + 1);
      res.status(400).json({ error: 'Código MFA incorrecto.' });
    }
  } catch (error) {
    next(error);
  }
};
