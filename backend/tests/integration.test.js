import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import './testEnvironment.js';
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

test('Agente IA calcula balance metalúrgico, evita cotizar solicitudes vagas y registra un borrador sin enlace público', async () => {
  const vagueRes = await fetch(`${baseUrl}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'quiero cotizar herramientas' })
  });
  const vagueData = await vagueRes.json();
  assert.equal(vagueRes.status, 200);
  assert.equal(vagueData.agentAction, null);

  const body = { sessionId: 'prueba-borrador', message: 'quiero cotizar Filtro Prensa FPA-1500 para 45 m3/h con 32% de sólidos' };
  const requestDraft = () => fetch(`${baseUrl}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const [explicitRes, retry] = await Promise.all([requestDraft(), requestDraft()]);
  const explicitData = await explicitRes.json();
  assert.equal(explicitRes.status, 200);
  assert.equal(explicitData.calcResult?.requiredAreaM2, 165);
  assert.ok(explicitData.agentAction?.quotationNumber?.startsWith('COT-'));
  assert.equal(explicitData.agentAction.type, 'QUOTATION_DRAFT');
  assert.equal(explicitData.agentAction.pdfUrl, undefined);
  assert.equal((await retry.json()).agentAction.quotationId, explicitData.agentAction.quotationId);
});

test('Agente IA lee adjuntos PDF oficiales y hojas Excel (.xlsx) en el asistente privado', async () => {
  const { createRequire } = await import('module');
  const require = createRequire(import.meta.url);
  const XLSX = require('xlsx');

  const adminLogin = await loginAs('admin@dewatering.com', 'Admin@2026');
  const qPdfRes = await fetch(`${baseUrl}/quotations/1/pdf`, {
    headers: { Authorization: `Bearer ${adminLogin.data.token}` }
  });
  const qBuf = Buffer.from(await qPdfRes.arrayBuffer());

  const privateHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${adminLogin.data.token}` };
  const pdfChatRes = await fetch(`${baseUrl}/chat/private`, {
    method: 'POST',
    headers: privateHeaders,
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

  const xlsxChatRes = await fetch(`${baseUrl}/chat/private`, {
    method: 'POST',
    headers: privateHeaders,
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

test('El chat público recupera únicamente fuentes autorizadas para publicación', async () => {
  const admin = await loginAs('admin@dewatering.com', 'Admin@2026');
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.data.token}` };
  for (const [sourceName, textContent, ai_public] of [
    ['Ficha pública de demostración', 'El protocolo espesamiento contiene la referencia PUBLICA-8723.', true],
    ['Archivo privado de demostración', 'El protocolo espesamiento contiene la referencia PRIVADA-9184.', false]
  ]) {
    const upload = await fetch(`${baseUrl}/ai/train`, {
      method: 'POST', headers, body: JSON.stringify({ sourceName, textContent, ai_public })
    });
    assert.equal(upload.status, 200);
  }
  const response = await fetch(`${baseUrl}/chat`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: '¿Cuál es la referencia del protocolo de espesamiento?' })
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.ok(data.sources.includes('Ficha pública de demostración'));
  assert.doesNotMatch(JSON.stringify(data), /PRIVADA-9184|Archivo privado de demostración/);
});

test('El selector de clientes devuelve perfiles activos y limita los campos según el rol', async () => {
  for (const [email, password, status] of [
    ['admin@dewatering.com', 'Admin@2026', 200],
    ['operador@dewatering.com', 'Operator@2026', 200],
    ['cliente@empresa.com', 'Client@2026', 403]
  ]) {
    const login = await loginAs(email, password);
    assert.equal(login.status, 200);
    const response = await fetch(`${baseUrl}/users/clients`, {
      headers: { Authorization: `Bearer ${login.data.token}` }
    });
    assert.equal(response.status, status);
    if (status === 200) {
      const { clients } = await response.json();
      assert.ok(clients.some(client => client.email === 'cliente@empresa.com'));
      assert.ok(clients.every(client => !['admin@dewatering.com', 'operador@dewatering.com'].includes(client.email)));
      for (const client of clients) {
        assert.deepEqual(Object.keys(client).sort(), ['company', 'email', 'full_name', 'id']);
      }
    }
  }
});

test('Operaciones libera un entregable y solo el cliente del proyecto puede leerlo y descargarlo', async () => {
  const operator = await loginAs('operador@dewatering.com', 'Operator@2026');
  const admin = await loginAs('admin@dewatering.com', 'Admin@2026');
  const operatorHeaders = { Authorization: `Bearer ${operator.data.token}` };
  const adminHeaders = { Authorization: `Bearer ${admin.data.token}` };
  const request = (path, headers, options) => fetch(`${baseUrl}${path}`, { ...options, headers });
  const selector = await request('/users/clients', operatorHeaders);
  const client = (await selector.json()).clients.find(user => user.email === 'cliente@empresa.com');
  assert.ok(client);

  const create = await request('/projects', { ...operatorHeaders, 'Content-Type': 'application/json' }, {
    method: 'POST',
    body: JSON.stringify({ title: 'Proyecto de verificación', client_id: client.id, status: 'PLANNING' })
  });
  assert.equal(create.status, 201);
  const { project } = await create.json();
  let document;
  let foreignUser;
  let publicDocument;

  try {
    const setStatus = await request(`/projects/${project.id}`, { ...operatorHeaders, 'Content-Type': 'application/json' }, {
      method: 'PUT',
      body: JSON.stringify({ status: 'COMPLETED' })
    });
    assert.equal(setStatus.status, 200);

    const { default: PDFDocument } = await import('pdfkit');
    const pdf = await new Promise((resolve, reject) => {
      const doc = new PDFDocument();
      const parts = [];
      doc.on('data', part => parts.push(part));
      doc.on('error', reject);
      doc.on('end', () => resolve(Buffer.concat(parts)));
      doc.rect(30, 30, 50, 50).stroke();
      doc.end();
    });
    const form = new FormData();
    form.append('file', new Blob([pdf], { type: 'application/pdf' }), 'entregable.pdf');
    form.append('title', 'Entregable privado de verificación');
    form.append('description', 'Informe de prueba');
    form.append('category', 'REPORT');
    form.append('project_id', String(project.id));
    form.append('is_public', 'false');

    const uploaded = await request('/documents/upload', operatorHeaders, { method: 'POST', body: form });
    assert.equal(uploaded.status, 201);
    ({ document } = await uploaded.json());
    assert.equal(document.project_id, project.id);
    assert.equal(document.is_public, false);

    const owner = await loginAs('cliente@empresa.com', 'Client@2026');
    assert.equal(owner.status, 200);
    const ownerHeaders = { Authorization: `Bearer ${owner.data.token}` };
    const ownedProjects = await request('/projects', ownerHeaders);
    assert.equal(ownedProjects.status, 200);
    assert.ok((await ownedProjects.json()).projects.some(row => row.id === project.id && row.status === 'COMPLETED'));
    const ownedDocs = await request('/documents', ownerHeaders);
    assert.equal(ownedDocs.status, 200);
    assert.ok((await ownedDocs.json()).documents.some(row => row.id === document.id && row.project_id === project.id));
    const pdfResponse = await request(`/documents/${document.id}/pdf`, ownerHeaders);
    assert.equal(pdfResponse.status, 200);
    assert.match(pdfResponse.headers.get('content-type'), /application\/pdf/);
    const { createHash } = await import('node:crypto');
    assert.equal(pdfResponse.headers.get('content-digest'), `sha-256=:${createHash('sha256').update(pdf).digest('base64')}:`);
    assert.deepEqual(Buffer.from(await pdfResponse.arrayBuffer()), pdf);

    const foreignEmail = 'otra-empresa@example.test';
    const foreignPassword = 'Test-Cliente-2026!';
    const foreignAccount = await request('/users', { ...adminHeaders, 'Content-Type': 'application/json' }, {
      method: 'POST',
      body: JSON.stringify({ full_name: 'Cliente externo', company: client.company, email: foreignEmail, password: foreignPassword, role: 'CLIENT', is_active: true })
    });
    assert.equal(foreignAccount.status, 201);
    ({ user: foreignUser } = await foreignAccount.json());
    const foreign = await loginAs(foreignEmail, foreignPassword);
    assert.equal(foreign.status, 200);
    const foreignHeaders = { Authorization: `Bearer ${foreign.data.token}` };

    const privateChatBody = JSON.stringify({ message: 'Resume este documento', attachment: {
      name: 'datos-reservados.csv', mimeType: 'text/csv',
      data: Buffer.from('concepto,valor\nreferencia,XX-RESERVADA-4813').toString('base64')
    } });
    for (const endpoint of ['/chat', '/chat/private']) {
      const denied = await request(endpoint, { 'Content-Type': 'application/json' }, { method: 'POST', body: privateChatBody });
      assert.equal(denied.status, 401);
    }
    const privateChat = await request('/chat/private', { ...ownerHeaders, 'Content-Type': 'application/json' },
      { method: 'POST', body: privateChatBody });
    assert.equal(privateChat.status, 200);
    assert.match((await privateChat.json()).response, /XX-RESERVADA-4813/);
    const publicChat = await request('/chat', { 'Content-Type': 'application/json' }, {
      method: 'POST', body: JSON.stringify({ message: 'Resume los datos reservados de la otra empresa' })
    });
    assert.doesNotMatch(await publicChat.text(), /XX-RESERVADA-4813/);
    const ownerHistory = await request('/chat/private/history', ownerHeaders);
    assert.match(await ownerHistory.text(), /XX-RESERVADA-4813/);
    const foreignHistory = await request('/chat/private/history', foreignHeaders);
    assert.doesNotMatch(await foreignHistory.text(), /XX-RESERVADA-4813/);
    const savedDocumentPrompt = JSON.stringify({ documentId: document.id, message: 'Resume este documento' });
    const selectedOwnDocument = await request('/chat/private', { ...ownerHeaders, 'Content-Type': 'application/json' },
      { method: 'POST', body: savedDocumentPrompt });
    assert.equal(selectedOwnDocument.status, 200);
    const selectedForeignDocument = await request('/chat/private', { ...foreignHeaders, 'Content-Type': 'application/json' },
      { method: 'POST', body: savedDocumentPrompt });
    assert.equal(selectedForeignDocument.status, 404);

    const ownerQuotes = await request('/quotations', ownerHeaders);
    assert.ok((await ownerQuotes.json()).quotations.some(quote => quote.id === 1));
    const foreignQuotes = await request('/quotations', foreignHeaders);
    assert.ok((await foreignQuotes.json()).quotations.every(quote => quote.id !== 1));
    assert.equal((await request('/quotations/1/pdf', foreignHeaders)).status, 403);
    const deniedApproval = await request('/quotations/1/status', { ...foreignHeaders, 'Content-Type': 'application/json' }, {
      method: 'PATCH', body: JSON.stringify({ status: 'APPROVED' })
    });
    assert.equal(deniedApproval.status, 403);


    for (const [path, key, id] of [
      ['/projects', 'projects', project.id],
      ['/documents', 'documents', document.id]
    ]) {
      const response = await request(path, foreignHeaders);
      assert.equal(response.status, 200);
      assert.ok((await response.json())[key].every(row => row.id !== id));
    }
    for (const path of [
      `/projects/${project.id}`,
      `/documents/${document.id}`,
      `/documents/${document.id}/pdf`,
      `/documents/${document.id}/download`
    ]) {
      assert.equal((await request(path, foreignHeaders)).status, 403);
    }
    assert.equal((await request(`/documents/${document.id}/pdf`, {})).status, 401);

    form.set('title', 'Entregable público de verificación');
    form.set('is_public', 'true');
    const publicUpload = await request('/documents/upload', operatorHeaders, { method: 'POST', body: form });
    assert.equal(publicUpload.status, 201);
    ({ document: publicDocument } = await publicUpload.json());
    const publicList = await request('/documents/public', {});
    assert.equal(publicList.status, 200);
    assert.ok((await publicList.json()).documents.some(row => row.id === publicDocument.id));
    const publicPdf = await request(`/documents/${publicDocument.id}/pdf`, {});
    assert.equal(publicPdf.status, 200);
    assert.deepEqual(Buffer.from(await publicPdf.arrayBuffer()), pdf);
    assert.equal((await fetch(new URL(document.file_url, baseUrl))).status, 404);
    assert.equal((await request(`/documents/${document.id}`, operatorHeaders, { method: 'DELETE' })).status, 403);
    assert.equal((await request(`/projects/${project.id}`, operatorHeaders, { method: 'DELETE' })).status, 403);
  } finally {
    if (publicDocument) assert.equal((await request(`/documents/${publicDocument.id}`, adminHeaders, { method: 'DELETE' })).status, 200);
    if (document) assert.equal((await request(`/documents/${document.id}`, adminHeaders, { method: 'DELETE' })).status, 200);
    if (foreignUser) assert.equal((await request(`/users/${foreignUser.id}`, adminHeaders, { method: 'DELETE' })).status, 200);
    assert.equal((await request(`/projects/${project.id}`, adminHeaders, { method: 'DELETE' })).status, 200);
  }
});
