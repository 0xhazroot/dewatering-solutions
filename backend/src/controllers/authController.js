import bcrypt from 'bcrypt';
import speakeasy from 'speakeasy';
import authService from '../services/authService.js';
import auditService from '../services/auditService.js';
import userModel from '../models/userModel.js';
import leadModel from '../models/leadModel.js';

const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export const register = async (req, res, next) => {
  try {
    const newUser = await authService.register(req.body);
    await auditService.log(req, 'REGISTER', 'USER', newUser.id, null, { email: newUser.email, role: newUser.role });
    res.status(201).json({ message: 'Usuario registrado exitosamente.', user: newUser });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email y password son obligatorios.' });
    }
    const result = await authService.login(email, password);

    if (result.mfaRequired) {
      return res.status(202).json({
        mfaRequired: true,
        userId: result.userId,
        email: result.email,
        mfaToken: result.mfaToken
      });
    }

    await auditService.log(req, 'LOGIN', 'USER', result.user.id, null, { email: result.user.email });
    res.json({ message: 'Login exitoso.', token: result.token, user: result.user });
  } catch (error) {
    next(error);
  }
};

export const getProfile = async (req, res, next) => {
  try {
    const user = await userModel.findById(req.user.userId);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
    res.json({ user });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const { full_name, phone, company, position, backup_email, avatar_url } = req.body;

    const updateData = {};
    if (full_name !== undefined) updateData.full_name = full_name;
    if (phone !== undefined) updateData.phone = phone;
    if (company !== undefined) updateData.company = company;
    if (position !== undefined) updateData.position = position;
    if (backup_email !== undefined) updateData.backup_email = backup_email;

    if (avatar_url !== undefined) {
      if (
        avatar_url !== null &&
        avatar_url !== '' &&
        !String(avatar_url).startsWith('https://') &&
        !String(avatar_url).startsWith('http://') &&
        !String(avatar_url).startsWith('/uploads/') &&
        !String(avatar_url).startsWith('data:image/')
      ) {
        return res.status(400).json({ error: 'Formato de URL de avatar no permitido.' });
      }
      updateData.avatar_url = avatar_url;
    }

    const updatedUser = await userModel.update(userId, updateData);
    if (!updatedUser) return res.status(404).json({ error: 'Usuario no encontrado.' });

    await auditService.log(req, 'UPDATE_PROFILE', 'USER', userId, null, { full_name: updatedUser.full_name });
    res.json({ message: 'Perfil actualizado exitosamente', user: updatedUser });
  } catch (error) {
    next(error);
  }
};

export const changeOwnPassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    await authService.changeOwnPassword(req.user.userId, currentPassword, newPassword);
    await auditService.log(req, 'CHANGE_PASSWORD', 'USER', req.user.userId);
    res.json({ message: 'Contraseña actualizada correctamente.' });
  } catch (error) {
    next(error);
  }
};

export const checkRecoveryOptions = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Ingrese su correo corporativo.' });
    const user = await userModel.findByEmail(email.toLowerCase().trim());

    if (!user) {
      return res.status(404).json({ error: 'No se encontró ninguna cuenta asociada a este correo corporativo.' });
    }

    let masked_backup = null;
    if (user.backup_email && user.backup_email.includes('@')) {
      const [name, domain] = user.backup_email.split('@');
      masked_backup = `${name.charAt(0)}${'*'.repeat(name.length > 2 ? 4 : 2)}${name.slice(-1)}@${domain}`;
    }

    res.json({
      has_backup: Boolean(user.backup_email),
      masked_backup,
      has_mfa: Boolean(user.mfa_enabled)
    });
  } catch (error) {
    next(error);
  }
};

export const requestSupportRecovery = async (req, res, next) => {
  try {
    const { email, method = 'ADMIN_TICKET' } = req.body;
    if (!email) return res.status(400).json({ error: 'Correo requerido.' });

    const user = await userModel.findByEmail(email.toLowerCase().trim());
    if (user) {
      await auditService.log(req, 'RECOVERY_REQUEST', 'USER', user.id, null, { email: user.email, method });
      await leadModel.create({
        contact_name: user.full_name || 'Usuario Corporativo',
        contact_email: user.email,
        contact_phone: user.phone || null,
        company_name: user.company || 'Soporte Acceso Portal',
        company_sector: 'Soporte TI',
        source: 'RECOVERY',
        service_interest: 'Restablecimiento de Credenciales',
        message: `[Ticket Automático TI] Solicitud de restablecimiento de contraseña vía ${method} para la cuenta ${user.email}.`,
        priority: 'HIGH'
      }).catch(() => {});
    }

    res.json({
      message: 'Solicitud de recuperación registrada en Mesa de Ayuda TI. Un administrador validará su identidad.'
    });
  } catch (error) {
    next(error);
  }
};

export const resetPasswordWithMfa = async (req, res, next) => {
  try {
    const { email, totpCode, newPassword } = req.body;
    if (!email || !totpCode || !newPassword) {
      return res.status(400).json({ error: 'Correo, código MFA y nueva contraseña son obligatorios.' });
    }
    if (!PASSWORD_REGEX.test(newPassword)) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener mínimo 8 caracteres, 1 mayúscula, 1 número y 1 carácter especial.' });
    }

    const user = await userModel.findByEmail(email.toLowerCase().trim());
    if (!user || !user.mfa_enabled) {
      return res.status(400).json({ error: 'Esta cuenta no tiene MFA activo para recuperación directa.' });
    }

    const secret = await userModel.getMfaSecret(user.id);
    const verified = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token: String(totpCode).trim(),
      window: 1
    });

    if (!verified) {
      return res.status(401).json({ error: 'Código Authenticator inválido o expirado.' });
    }

    const hash = await bcrypt.hash(newPassword, 12);
    await userModel.updatePassword(user.id, hash);
    await auditService.log(req, 'RESET_PASSWORD_MFA', 'USER', user.id);
    res.json({ message: 'Contraseña restablecida exitosamente mediante verificación MFA.' });
  } catch (error) {
    next(error);
  }
};
