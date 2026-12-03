import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import 'dotenv/config';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_unit_2026';
process.env.AWS_S3_BUCKET = '';

const { requireAuth } = await import('../src/middlewares/authMiddleware.js');
const { requireRole } = await import('../src/middlewares/rbacMiddleware.js');
const { enforceClientIsolation, enforceAttributePolicy } = await import('../src/middlewares/abacMiddleware.js');
const { default: errorHandler } = await import('../src/middlewares/errorHandler.js');
const { default: userModel } = await import('../src/models/userModel.js');
const { signQuotationDownloadToken, detectAndRunSizingCalculator } = await import('../src/controllers/chatController.js');
const { uploadFileBuffer, resolveDownloadUrl, deleteStoredFile, getStorageInfo } = await import('../src/config/storage.js');

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
}

test('requireAuth rechaza solicitudes sin Bearer token con 401 y permite token válido', () => {
  const resMissing = createMockRes();
  let called = false;
  requireAuth({ headers: {} }, resMissing, () => { called = true; });
  assert.equal(resMissing.statusCode, 401);
  assert.equal(called, false);

  const validToken = jwt.sign({ userId: 'u-1', role: 'SUPER_ADMIN' }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const reqOk = { headers: { authorization: `Bearer ${validToken}` } };
  const resOk = createMockRes();
  requireAuth(reqOk, resOk, () => { called = true; });
  assert.equal(called, true);
  assert.equal(reqOk.user.role, 'SUPER_ADMIN');
});

test('requireRole valida privilegios RBAC y devuelve 403 si el rol no está autorizado', () => {
  const middleware = requireRole(['SUPER_ADMIN']);
  const resDenied = createMockRes();
  let allowed = false;
  middleware({ user: { role: 'OPERATOR' } }, resDenied, () => { allowed = true; });
  assert.equal(resDenied.statusCode, 403);
  assert.equal(allowed, false);

  const resOk = createMockRes();
  middleware({ user: { role: 'SUPER_ADMIN' } }, resOk, () => { allowed = true; });
  assert.equal(allowed, true);
});

test('enforceClientIsolation inyecta clientScope solo para rol CLIENT', async (t) => {
  const restore = t.mock.method(userModel, 'findById', async () => ({
    id: 'client-123',
    email: 'cliente@empresa.com',
    company: 'Minera Andina SAC'
  }));

  const reqClient = { user: { userId: 'client-123', role: 'CLIENT', email: 'cliente@empresa.com' } };
  const resClient = createMockRes();
  let nextCalled = false;
  await enforceClientIsolation(reqClient, resClient, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.deepEqual(reqClient.clientScope, {
    userId: 'client-123',
    email: 'cliente@empresa.com',
    company: 'Minera Andina SAC'
  });

  const reqAdmin = { user: { userId: 'admin-1', role: 'SUPER_ADMIN' } };
  await enforceClientIsolation(reqAdmin, createMockRes(), () => {});
  assert.equal(reqAdmin.clientScope, undefined);
  restore.mock.restore();
});

test('enforceAttributePolicy bloquea campos protegidos a OPERATOR y permite a SUPER_ADMIN', () => {
  const policy = enforceAttributePolicy(['role', 'is_active']);

  const resBlocked = createMockRes();
  let allowed = false;
  policy({ user: { role: 'OPERATOR' }, body: { role: 'SUPER_ADMIN' } }, resBlocked, () => { allowed = true; });
  assert.equal(resBlocked.statusCode, 403);
  assert.equal(allowed, false);

  const resAdmin = createMockRes();
  policy({ user: { role: 'SUPER_ADMIN' }, body: { role: 'OPERATOR' } }, resAdmin, () => { allowed = true; });
  assert.equal(allowed, true);
});

test('errorHandler mapea errores PostgreSQL, JWT y oculta detalles 500 en producción', () => {
  const resDup = createMockRes();
  errorHandler({ code: '23505', message: 'duplicate key' }, {}, resDup, () => {});
  assert.equal(resDup.statusCode, 409);

  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const resProd = createMockRes();
  errorHandler(new Error('sensitive db trace'), {}, resProd, () => {});
  assert.equal(resProd.statusCode, 500);
  assert.equal(resProd.body.error, 'Error interno del servidor.');
  process.env.NODE_ENV = prevEnv;
});

test('signQuotationDownloadToken firma un token JWT válido para descarga PDF', () => {
  const token = signQuotationDownloadToken(42);
  assert.ok(token.length > 20);
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  assert.equal(decoded.purpose, 'QUOTATION_PDF');
  assert.equal(decoded.quotationId, '42');
});

test('detectAndRunSizingCalculator calcula balance metalúrgico y selecciona FPA-1500', () => {
  const res = detectAndRunSizingCalculator('Necesito dimensionar filtro para 45 m3/h con 32% de sólidos');
  assert.ok(res);
  assert.equal(res.flowM3h, 45);
  assert.equal(res.solidsPct, 32);
  assert.equal(res.requiredAreaM2, 165);
  assert.ok(res.recommendedFilter.includes('FPA-1500'));
});

test('storage local fallback sube, resuelve URL y elimina archivos sin S3 configurado', async () => {
  assert.equal(getStorageInfo().provider, 'LOCAL_DISK');
  const uploaded = await uploadFileBuffer({
    folder: 'test-unit',
    originalName: 'prueba-qa.txt',
    buffer: Buffer.from('Dewatering QA Test'),
    contentType: 'text/plain'
  });
  assert.equal(uploaded.provider, 'LOCAL_DISK');
  assert.ok(uploaded.fileUrl.startsWith('/uploads/test-unit/'));
  const resolved = await resolveDownloadUrl(uploaded.fileUrl);
  assert.equal(resolved, uploaded.fileUrl);
  await deleteStoredFile(uploaded.fileUrl);
});
