import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import './testEnvironment.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_unit_2026';
process.env.AWS_S3_BUCKET = '';

const { requireAuth } = await import('../src/middlewares/authMiddleware.js');
const { requireRole } = await import('../src/middlewares/rbacMiddleware.js');
const { enforceClientIsolation, enforceAttributePolicy } = await import('../src/middlewares/abacMiddleware.js');
const { default: errorHandler } = await import('../src/middlewares/errorHandler.js');
const { default: userModel } = await import('../src/models/userModel.js');
const { signQuotationDownloadToken, detectAndRunSizingCalculator, parseChatAttachment } = await import('../src/controllers/chatController.js');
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

function buildStoredZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };

  for (const { name, content } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const dataBuf = Buffer.from(content, 'utf8');
    const crc = crc32(dataBuf);

    const localHdr = Buffer.alloc(30);
    localHdr.writeUInt32LE(0x04034b50, 0);
    localHdr.writeUInt16LE(20, 4);
    localHdr.writeUInt32LE(crc, 14);
    localHdr.writeUInt32LE(dataBuf.length, 18);
    localHdr.writeUInt32LE(dataBuf.length, 22);
    localHdr.writeUInt16LE(nameBuf.length, 26);

    const centralHdr = Buffer.alloc(46);
    centralHdr.writeUInt32LE(0x02014b50, 0);
    centralHdr.writeUInt16LE(20, 4);
    centralHdr.writeUInt16LE(20, 6);
    centralHdr.writeUInt32LE(crc, 16);
    centralHdr.writeUInt32LE(dataBuf.length, 20);
    centralHdr.writeUInt32LE(dataBuf.length, 24);
    centralHdr.writeUInt16LE(nameBuf.length, 28);
    centralHdr.writeUInt32LE(offset, 42);

    localParts.push(localHdr, nameBuf, dataBuf);
    centralParts.push(centralHdr, nameBuf);
    offset += localHdr.length + nameBuf.length + dataBuf.length;
  }

  const centralSize = centralParts.reduce((s, b) => s + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

test('parseChatAttachment extrae PDF, Word (.docx), Excel (.xlsx), CSV e imágenes con protección de extensión', async () => {
  const { createRequire } = await import('module');
  const require = createRequire(import.meta.url);
  const XLSX = require('xlsx');
  const { default: PDFDocument } = await import('pdfkit');

  // 1. PDF generado con PDFKit
  const pdfBuf = await new Promise((resolve) => {
    const doc = new PDFDocument();
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.text('Cotizacion COT-2026-0008 Filtro Prensa FPA-1500 Total USD 100300');
    doc.end();
  });
  const parsedPdf = await parseChatAttachment({
    name: 'Cotizacion_COT-2026-0008.pdf',
    mimeType: 'application/pdf',
    data: pdfBuf.toString('base64')
  });
  assert.equal(parsedPdf.isImage, false);
  assert.ok(parsedPdf.extractedText.includes('COT-2026-0008'));
  assert.ok(parsedPdf.extractedText.includes('FPA-1500'));

  // 2. Word (.docx) OOXML real en memoria
  const docxBuf = buildStoredZip([
    {
      name: '[Content_Types].xml',
      content: '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'
    },
    {
      name: '_rels/.rels',
      content: '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'
    },
    {
      name: 'word/document.xml',
      content: '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Protocolo Tecnico Minera Cerro Verde Bomba BA-200</w:t></w:r></w:p></w:body></w:document>'
    }
  ]);
  const parsedDocx = await parseChatAttachment({
    name: 'Protocolo_Planta.docx',
    mimeType: '',
    data: docxBuf.toString('base64')
  });
  assert.equal(parsedDocx.isImage, false);
  assert.ok(parsedDocx.extractedText.includes('Minera Cerro Verde'));
  assert.ok(parsedDocx.extractedText.includes('BA-200'));

  // 3. Excel (.xlsx) incluso si el navegador reportara un MIME erróneo
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([
    ['Codigo', 'Equipo', 'Precio_USD'],
    ['FPA-1500', 'Filtro Prensa Automatico', 85000],
    ['EAC-20', 'Espesador High-Rate', 145000]
  ]);
  XLSX.utils.book_append_sheet(wb, ws, 'Equipos');
  const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const parsedXlsx = await parseChatAttachment({
    name: 'comparativo_equipos.xlsx',
    mimeType: 'image/jpeg',
    data: xlsxBuf.toString('base64')
  });
  assert.equal(parsedXlsx.isImage, false);
  assert.ok(parsedXlsx.extractedText.includes('FPA-1500'));
  assert.ok(parsedXlsx.extractedText.includes('85000'));

  // 4. CSV y PNG
  const parsedCsv = await parseChatAttachment({
    name: 'caudales.csv',
    mimeType: '',
    data: Buffer.from('tramo,caudal_m3h\nrelaves,45', 'utf8').toString('base64')
  });
  assert.equal(parsedCsv.isImage, false);
  assert.ok(parsedCsv.extractedText.includes('relaves,45'));

  const parsedImg = await parseChatAttachment({
    name: 'diagrama.png',
    mimeType: 'image/png',
    data: Buffer.from([137, 80, 78, 71]).toString('base64')
  });
  assert.equal(parsedImg.isImage, true);
  assert.equal(parsedImg.imageMime, 'image/png');
});
