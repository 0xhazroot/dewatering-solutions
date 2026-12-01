import storeModel from '../models/storeModel.js';
import auditService from '../services/auditService.js';

export const getAll = async (req, res, next) => {
  try {
    const stores = await storeModel.findAll();
    res.json({ stores });
  } catch (error) { next(error); }
};

export const create = async (req, res, next) => {
  try {
    if (!req.body.nombre || !req.body.ubicacion) {
      return res.status(400).json({ error: 'Nombre y ubicación de la sede son obligatorios.' });
    }
    const store = await storeModel.create(req.body);
    await auditService.log(req, 'CREATE', 'STORE', store.id, null, store);
    res.status(201).json({ message: 'Sucursal registrada.', store });
  } catch (error) { next(error); }
};

export const update = async (req, res, next) => {
  try {
    const old = await storeModel.findById(req.params.id);
    if (!old) return res.status(404).json({ error: 'Sucursal no encontrada.' });
    const store = await storeModel.update(req.params.id, req.body);
    await auditService.log(req, 'UPDATE', 'STORE', store.id, old, store);
    res.json({ message: 'Sucursal actualizada.', store });
  } catch (error) { next(error); }
};

export const remove = async (req, res, next) => {
  try {
    const store = await storeModel.delete(req.params.id);
    if (!store) return res.status(404).json({ error: 'Sucursal no encontrada.' });
    await auditService.log(req, 'DELETE', 'STORE', store.id, store, null);
    res.json({ message: 'Sucursal eliminada.' });
  } catch (error) { next(error); }
};
