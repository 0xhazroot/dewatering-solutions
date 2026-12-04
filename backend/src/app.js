import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import errorHandler from './middlewares/errorHandler.js';
import { requireAuth } from './middlewares/authMiddleware.js';
import { requireRole } from './middlewares/rbacMiddleware.js';
import { LOCAL_UPLOADS_DIR, getStorageInfo } from './config/storage.js';
import { query, getDbEngineState } from './config/db.js';

// Rutas de la plataforma Dewatering Solutions
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import leadRoutes from './routes/leadRoutes.js';
import quotationRoutes from './routes/quotationRoutes.js';
import serviceRoutes from './routes/serviceRoutes.js';
import productRoutes from './routes/productRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import auditRoutes from './routes/auditRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import storeRoutes from './routes/storeRoutes.js';

const app = express();

// Middlewares Globales
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ limit: '15mb', extended: true }));
app.use(morgan('dev'));

// Servir respaldos locales si aplica
app.use('/uploads', (req, res, next) => {
  let segments;
  try {
    segments = decodeURIComponent(req.path).toLowerCase().split(/[\\/]+/);
  } catch {
    return res.sendStatus(400);
  }
  if (segments.some(segment => ['documents', 'ai-training'].includes(segment.replace(/[. ]+$/, '')))) {
    return res.sendStatus(404);
  }
  next();
}, express.static(LOCAL_UPLOADS_DIR));

// ==================== RUTAS ====================
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/quotations', quotationRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/products', productRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/stores', storeRoutes);

// Health Check con telemetría real de BD y AWS S3
app.get('/api/live', (_req, res) => res.json({ status: 'ok' }));

app.get('/api/health', async (_req, res) => {
  let dbStatus = 'connected';
  try {
    await query('SELECT 1');
    if (getDbEngineState() === 'in_memory_fallback') {
      dbStatus = 'in_memory_fallback';
    }
  } catch (_) {
    dbStatus = 'degraded';
  }
  res.status(dbStatus === 'degraded' ? 503 : 200).json({
    status: dbStatus === 'degraded' ? 'degraded' : 'ok',
    message: 'Dewatering Solutions API is running.',
    version: '1.1.0',
    database: dbStatus,
    storage: getStorageInfo(),
    endpoints: [
      '/api/auth', '/api/users', '/api/leads', '/api/quotations',
      '/api/services', '/api/products', '/api/projects', '/api/documents',
      '/api/stores', '/api/audit', '/api/chat', '/api/ai', '/api/dashboard'
    ]
  });
});

// Dashboard KPIs agregados (protegido con middlewares oficiales)
app.get('/api/dashboard', requireAuth, requireRole(['SUPER_ADMIN', 'OPERATOR']), async (_req, res, next) => {
  try {
    const [userModel, leadModel, quotationModel, projectModel, storeModel, auditModel] = await Promise.all([
      import('./models/userModel.js'),
      import('./models/leadModel.js'),
      import('./models/quotationModel.js'),
      import('./models/projectModel.js'),
      import('./models/storeModel.js'),
      import('./models/auditModel.js')
    ]);

    const [users, leads, quotations, projects, stores, audit] = await Promise.all([
      userModel.default.getStats(),
      leadModel.default.getStats(),
      quotationModel.default.getStats(),
      projectModel.default.getStats(),
      storeModel.default.findAll(),
      auditModel.default.getStats()
    ]);

    res.json({ users, leads, quotations, projects, storesCount: stores.length, audit });
  } catch (error) { next(error); }
});

// 404
app.use((_req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Error handler global
app.use(errorHandler);

export default app;
