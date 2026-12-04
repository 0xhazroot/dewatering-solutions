import userModel from '../models/userModel.js';
import auditService from '../services/auditService.js';
import bcrypt from 'bcrypt';

const VALID_ROLES = ['SUPER_ADMIN', 'OPERATOR', 'CLIENT'];
const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export const getAll = async (req, res, next) => {
  try {
    const users = await userModel.findAll(req.query);
    res.json({ users });
  } catch (error) { next(error); }
};

export const getById = async (req, res, next) => {
  try {
    const user = await userModel.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
    res.json({ user });
  } catch (error) { next(error); }
};

export const create = async (req, res, next) => {
  try {
    const { email, password, full_name, phone, company, position, role = 'CLIENT', is_active = true } = req.body;
    if (!email || !password || !full_name) {
      return res.status(400).json({ error: 'Nombre completo, correo y contraseña son obligatorios.' });
    }
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ error: 'Rol inválido. Use SUPER_ADMIN, OPERATOR o CLIENT.' });
    }
    if (!PASSWORD_REGEX.test(password)) {
      return res.status(400).json({ error: 'La contraseña debe tener mínimo 8 caracteres, 1 mayúscula, 1 número y 1 carácter especial.' });
    }
    const existing = await userModel.findByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'El correo electrónico ya está registrado.' });
    }
    const password_hash = await bcrypt.hash(password, 12);
    const user = await userModel.create({
      email,
      password_hash,
      full_name,
      phone,
      company,
      position,
      role,
      is_active: Boolean(is_active)
    });
    await auditService.log(req, 'CREATE', 'USER', user.id, null, { email: user.email, role: user.role, is_active: user.is_active });
    res.status(201).json({ message: 'Usuario creado exitosamente.', user });
  } catch (error) { next(error); }
};

export const update = async (req, res, next) => {
  try {
    const old = await userModel.findById(req.params.id);
    if (!old) return res.status(404).json({ error: 'Usuario no encontrado.' });

    const currentUserId = req.user?.userId || req.user?.id;
    if (currentUserId && String(currentUserId) === String(req.params.id) && req.body.is_active === false) {
      return res.status(400).json({ error: 'No puedes desactivar tu propia cuenta en sesión activa.' });
    }

    const sanitized = {};
    for (const key of ['full_name', 'phone', 'company', 'position', 'role', 'is_active', 'avatar_url', 'backup_email']) {
      if (req.body[key] !== undefined) {
        if (key === 'role' && !VALID_ROLES.includes(req.body.role)) {
          return res.status(400).json({ error: 'Rol inválido. Use SUPER_ADMIN, OPERATOR o CLIENT.' });
        }
        sanitized[key] = req.body[key];
      }
    }

    if (req.body.password && String(req.body.password).trim() !== '') {
      const rawPass = String(req.body.password).trim();
      if (!PASSWORD_REGEX.test(rawPass)) {
        return res.status(400).json({ error: 'La nueva contraseña debe tener mínimo 8 caracteres, 1 mayúscula, 1 número y 1 carácter especial.' });
      }
      const hash = await bcrypt.hash(rawPass, 12);
      await userModel.updatePassword(req.params.id, hash);
      await auditService.log(req, 'CHANGE_PASSWORD', 'USER', req.params.id);
    }

    const user = await userModel.update(req.params.id, sanitized);
    await auditService.log(req, 'UPDATE', 'USER', user.id, old, user);
    res.json({ message: 'Usuario actualizado.', user });
  } catch (error) { next(error); }
};

export const toggleActive = async (req, res, next) => {
  try {
    const is_active = req.body.is_active !== undefined
      ? req.body.is_active
      : (req.body.activo !== undefined ? req.body.activo : req.body.status);

    const currentUserId = req.user?.userId || req.user?.id;
    if (currentUserId && String(currentUserId) === String(req.params.id) && !is_active) {
      return res.status(400).json({ error: 'No puedes desactivar tu propia cuenta en sesión.' });
    }

    const user = await userModel.toggleActive(req.params.id, Boolean(is_active));
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
    await auditService.log(req, is_active ? 'ACTIVATE' : 'DEACTIVATE', 'USER', user.id, null, { is_active: Boolean(is_active) });
    res.json({ message: `Usuario ${is_active ? 'activado' : 'desactivado'}.`, user });
  } catch (error) { next(error); }
};

export const changePassword = async (req, res, next) => {
  try {
    const { new_password } = req.body;
    if (!new_password) return res.status(400).json({ error: 'Nueva contraseña requerida.' });
    if (!PASSWORD_REGEX.test(new_password)) {
      return res.status(400).json({ error: 'La contraseña debe tener mínimo 8 caracteres, 1 mayúscula, 1 número y 1 carácter especial.' });
    }
    const hash = await bcrypt.hash(new_password, 12);
    const user = await userModel.updatePassword(req.params.id, hash);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
    await auditService.log(req, 'CHANGE_PASSWORD', 'USER', user.id);
    res.json({ message: 'Contraseña actualizada.' });
  } catch (error) { next(error); }
};

export const remove = async (req, res, next) => {
  try {
    const currentUserId = req.user?.userId || req.user?.id;
    if (currentUserId && String(currentUserId) === String(req.params.id)) {
      return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta en sesión activa.' });
    }
    const existing = await userModel.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Usuario no encontrado.' });

    const user = await userModel.delete(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
    await auditService.log(req, 'DELETE', 'USER', user.id, existing, null);
    res.json({
      message: user.deactivatedOnly
        ? 'El usuario posee registros históricos asociados y fue desactivado de forma segura.'
        : 'Usuario eliminado exitosamente.'
    });
  } catch (error) { next(error); }
};

export const getStats = async (req, res, next) => {
  try {
    const stats = await userModel.getStats();
    res.json({ stats });
  } catch (error) { next(error); }
};

export const getClients = async (_req, res, next) => {
  try {
    const clients = await userModel.findActiveClients();
    res.json({ clients });
  } catch (error) { next(error); }
};
