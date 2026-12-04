import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import 'dotenv/config';
import app from '../src/app.js';

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}/api`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

async function loginAs(email, password) {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  return { status: res.status, data: await res.json() };
}

test('GET /api/health responde 200 con endpoints registrados', async () => {
  const res = await fetch(`${baseUrl}/health`);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.status, 'ok');
  assert.ok(Array.isArray(body.endpoints));
  assert.ok(body.endpoints.includes('/api/stores'));
});

test('Autenticación funciona para los 3 roles y rechaza clave inválida con 401', async () => {
  const bad = await loginAs('admin@dewatering.com', 'ClaveIncorrecta!');
  assert.equal(bad.status, 401);

  for (const [email, password, role] of [
    ['admin@dewatering.com', 'Admin@2026', 'SUPER_ADMIN'],
    ['operador@dewatering.com', 'Operator@2026', 'OPERATOR'],
    ['cliente@empresa.com', 'Client@2026', 'CLIENT']
  ]) {
    const ok = await loginAs(email, password);
    assert.equal(ok.status, 200);
    assert.equal(ok.data.user?.role, role);
    assert.ok(ok.data.token);
  }
});

test('RBAC y aislamiento multi-tenant bloquean accesos indebidos con 403', async () => {
  const clientLogin = await loginAs('cliente@empresa.com', 'Client@2026');
  const foreignQuote = await fetch(`${baseUrl}/quotations/2`, {
    headers: { Authorization: `Bearer ${clientLogin.data.token}` }
  });
  assert.equal(foreignQuote.status, 403);

  const opLogin = await loginAs('operador@dewatering.com', 'Operator@2026');
  const auditForbidden = await fetch(`${baseUrl}/audit`, {
    headers: { Authorization: `Bearer ${opLogin.data.token}` }
  });
  assert.equal(auditForbidden.status, 403);

  const usersForbidden = await fetch(`${baseUrl}/users`, {
    headers: { Authorization: `Bearer ${opLogin.data.token}` }
  });
  assert.equal(usersForbidden.status, 403);
});

test('Endpoints públicos de catálogo, sucursales, documentos y leads responden correctamente', async () => {
  const [productsRes, servicesRes, storesRes, docsRes] = await Promise.all([
    fetch(`${baseUrl}/products`),
    fetch(`${baseUrl}/services`),
    fetch(`${baseUrl}/stores`),
    fetch(`${baseUrl}/documents/public`)
  ]);
  assert.equal(productsRes.status, 200);
  assert.equal(servicesRes.status, 200);
  assert.equal(storesRes.status, 200);
  assert.equal(docsRes.status, 200);

  const unauthLeadRes = await fetch(`${baseUrl}/leads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contact_name: 'Unauth', contact_email: 'x@y.com' })
  });
  assert.equal(unauthLeadRes.status, 401);

  const leadRes = await fetch(`${baseUrl}/leads/public`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contact_name: 'Prueba Automatizada',
      contact_email: 'qa-test@minera-demo.pe',
      company_name: 'Minera QA SAC',
      service_interest: 'Capacitación Técnica',
      source: 'TRAINING_WEB',
      message: 'Solicitud de prueba automatizada'
    })
  });
  assert.equal(leadRes.status, 201);
});

test('Generación de PDFs oficiales de cotización y Dossier ISO 9001', async () => {
  const adminLogin = await loginAs('admin@dewatering.com', 'Admin@2026');
  const qPdfRes = await fetch(`${baseUrl}/quotations/1/pdf`, {
    headers: { Authorization: `Bearer ${adminLogin.data.token}` }
  });
  const qBuf = Buffer.from(await qPdfRes.arrayBuffer());
  assert.equal(qPdfRes.status, 200);
  assert.equal(qBuf.subarray(0, 5).toString(), '%PDF-');

  const dPdfRes = await fetch(`${baseUrl}/documents/DOC-2025-210/pdf`);
  const dBuf = Buffer.from(await dPdfRes.arrayBuffer());
  assert.equal(dPdfRes.status, 200);
  assert.equal(dBuf.subarray(0, 5).toString(), '%PDF-');
});

test('Agente IA calcula balance metalúrgico, evita cotizar solicitudes vagas y emite PDF firmado cuando se indica equipo', async () => {
  const vagueRes = await fetch(`${baseUrl}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'quiero cotizar herramientas' })
  });
  const vagueData = await vagueRes.json();
  assert.equal(vagueRes.status, 200);
  assert.equal(vagueData.agentAction, null);

  const explicitRes = await fetch(`${baseUrl}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'quiero cotizar Filtro Prensa FPA-1500 para 45 m3/h con 32% de sólidos' })
  });
  const explicitData = await explicitRes.json();
  assert.equal(explicitRes.status, 200);
  assert.equal(explicitData.calcResult?.requiredAreaM2, 165);
  assert.ok(explicitData.agentAction?.quotationNumber?.startsWith('COT-'));
  assert.ok(explicitData.agentAction?.pdfUrl?.includes('dl_token='));
});

test('Agente IA lee adjuntos PDF oficiales y hojas Excel (.xlsx) directamente en POST /api/chat', async () => {
  const { createRequire } = await import('module');
  const require = createRequire(import.meta.url);
  const XLSX = require('xlsx');

  const adminLogin = await loginAs('admin@dewatering.com', 'Admin@2026');
  const qPdfRes = await fetch(`${baseUrl}/quotations/1/pdf`, {
    headers: { Authorization: `Bearer ${adminLogin.data.token}` }
  });
  const qBuf = Buffer.from(await qPdfRes.arrayBuffer());

  const pdfChatRes = await fetch(`${baseUrl}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: '',
      attachment: {
        name: 'Cotizacion_COT-2026-0001.pdf',
        mimeType: 'application/pdf',
        data: qBuf.toString('base64')
      }
    })
  });
  const pdfChatData = await pdfChatRes.json();
  assert.equal(pdfChatRes.status, 200);
  assert.equal(pdfChatData.agentAction, null);
  assert.ok(pdfChatData.response && pdfChatData.response.length > 20);
  assert.ok(pdfChatData.sources.some((s) => s.includes('Cotizacion_COT-2026-0001.pdf')));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([
    ['Item', 'Equipo', 'Monto_USD'],
    [1, 'Filtro Prensa FPA-1500', 85000]
  ]);
  XLSX.utils.book_append_sheet(wb, ws, 'Presupuesto');
  const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  const xlsxChatRes = await fetch(`${baseUrl}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: 'Indica qué equipo aparece en esta hoja Excel',
      attachment: {
        name: 'presupuesto_planta.xlsx',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        data: xlsxBuf.toString('base64')
      }
    })
  });
  const xlsxChatData = await xlsxChatRes.json();
  assert.equal(xlsxChatRes.status, 200);
  assert.ok(xlsxChatData.response.toLowerCase().includes('fpa-1500') || xlsxChatData.response.toLowerCase().includes('filtro prensa'));
});
