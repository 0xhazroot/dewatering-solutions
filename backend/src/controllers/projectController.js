import userModel from '../models/userModel.js';
import projectModel from '../models/projectModel.js';
import auditService from '../services/auditService.js';

export const create = async (req, res, next) => {
  try {
    if (req.body.client_id) {
      const client = await userModel.findById(req.body.client_id);
      if (client?.role !== 'CLIENT' || !client.is_active) {
        return res.status(400).json({ error: 'Seleccione una cuenta de cliente activa.' });
      }
    }
    const project_number = await projectModel.getNextNumber();
    const project = await projectModel.create({ ...req.body, project_number });
    await auditService.log(req, 'CREATE', 'PROJECT', project.id, null, project);
    res.status(201).json({ message: 'Proyecto creado.', project });
  } catch (error) { next(error); }
};

export const getAll = async (req, res, next) => {
  try {
    const filters = { ...req.query };
    if (req.user?.role === 'CLIENT' && req.clientScope) {
      filters.client_id = req.clientScope.userId;
    }
    const projects = await projectModel.findAll(filters);
    res.json({ projects });
  } catch (error) { next(error); }
};

export const getById = async (req, res, next) => {
  try {
    const project = await projectModel.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado.' });
    if (req.user?.role === 'CLIENT' && String(project.client_id) !== String(req.user.userId)) {
      return res.status(403).json({ error: 'No tiene permisos para ver este proyecto.' });
    }
    res.json({ project });
  } catch (error) { next(error); }
};

export const update = async (req, res, next) => {
  try {
    const old = await projectModel.findById(req.params.id);
    if (!old) return res.status(404).json({ error: 'Proyecto no encontrado.' });
    const project = await projectModel.update(req.params.id, req.body);
    await auditService.log(req, 'UPDATE', 'PROJECT', project.id, old, project);
    res.json({ message: 'Proyecto actualizado.', project });
  } catch (error) { next(error); }
};

export const remove = async (req, res, next) => {
  try {
    const project = await projectModel.delete(req.params.id);
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado.' });
    await auditService.log(req, 'DELETE', 'PROJECT', project.id, project, null);
    res.json({ message: 'Proyecto eliminado.' });
  } catch (error) { next(error); }
};

export const getStats = async (req, res, next) => {
  try {
    const stats = await projectModel.getStats();
    res.json({ stats });
  } catch (error) { next(error); }
};
