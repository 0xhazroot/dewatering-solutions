import crypto from 'crypto';
import { createRequire } from 'module';
import jwt from 'jsonwebtoken';
import { GoogleGenAI } from '@google/genai';
import { query, withQuotationTransaction } from '../config/db.js';
import documentModel from '../models/documentModel.js';
import { openStoredFile } from '../config/storage.js';
import userModel from '../models/userModel.js';
import leadModel from '../models/leadModel.js';
import quotationModel from '../models/quotationModel.js';
import pdfParse from 'pdf-parse-new';
import dotenv from 'dotenv';

const require = createRequire(import.meta.url);
const mammoth = require('mammoth');
const XLSX = require('xlsx');

dotenv.config();

const geminiKey = process.env.GEMINI_API_KEY;
const groqKey = process.env.GROQ_API_KEY;
const openRouterKey = process.env.OPENROUTER_API_KEY;
const WHATSAPP_CORPORATE_NUMBER = process.env.WHATSAPP_NUMBER || '51956710062';
const JWT_SECRET = process.env.JWT_SECRET;

let ai = null;
let aiVertex = null;
if (geminiKey) {
  try {
    if (geminiKey.startsWith('AQ.')) {
      aiVertex = new GoogleGenAI({ vertexai: true, apiKey: geminiKey });
    } else {
      ai = new GoogleGenAI({ apiKey: geminiKey });
    }
  } catch (_) {
    ai = null;
    aiVertex = null;
  }
}

export function signQuotationDownloadToken(quotationId) {
  if (!JWT_SECRET) return '';
  return jwt.sign({ purpose: 'QUOTATION_PDF', quotationId: String(quotationId) }, JWT_SECRET, { expiresIn: '15d' });
}

// Catálogo base garantizado de Dewatering Solutions con precios referenciales B2B para el Agente Transaccional
const DEFAULT_PRODUCTS = [
  {
    name: 'Filtro Prensa Automático FPA-1500',
    category: 'Filtros Prensa',
    origin: 'Italia',
    reference_price_usd: 85000,
    short_description: 'Filtro prensa de placas de alto rendimiento con sistema automático de apertura, descarga de queque y lavado de telas.',
    specifications: { capacidad: '50 m³/h', presion_max: '16 bar', area_filtracion: '200 m²', placas: 80, humedad_residual: '< 14%' }
  },
  {
    name: 'Filtro Prensa Manual FPM-800',
    category: 'Filtros Prensa',
    origin: 'Italia',
    reference_price_usd: 32000,
    short_description: 'Filtro prensa compacto para operaciones de menor escala, plantas piloto y efluentes industriales.',
    specifications: { capacidad: '15 m³/h', presion_max: '12 bar', area_filtracion: '60 m²', placas: 30 }
  },
  {
    name: 'Bomba de Alimentación Centrífuga BA-200',
    category: 'Bombas',
    origin: 'Sudáfrica',
    reference_price_usd: 18500,
    short_description: 'Bomba centrífuga de alta resistencia a la abrasión para alimentación de filtros prensa y transporte de relaves.',
    specifications: { caudal_max: '200 m³/h', presion_max: '10 bar', potencia: '75 kW', revestimiento: 'Elastómero / Aleación Alto Cromo' }
  },
  {
    name: 'Espesador de Alta Capacidad EAC-20',
    category: 'Espesadores',
    origin: 'Italia',
    reference_price_usd: 145000,
    short_description: 'Espesador continuo de 20m de diámetro con sistema de dilución de alimentación y control automático de torque.',
    specifications: { diametro: '20 m', capacidad: '500 TPD', tipo: 'High-Rate (Alta Capacidad)', descarga_solidos: '55% - 68% Cp' }
  },
  {
    name: 'Decanter Centrífugo DC-450',
    category: 'Decanters',
    origin: 'Italia',
    reference_price_usd: 68000,
    short_description: 'Centrífuga decanter horizontal para deshidratación continua de lodos finos y relaves mineros.',
    specifications: { capacidad: '45 m³/h', velocidad: '3200 RPM', potencia: '55 kW', fuerza_g: '3000 G' }
  },
  {
    name: 'Bomba Neumática de Diafragma BD-100',
    category: 'Bombas',
    origin: 'Sudáfrica',
    reference_price_usd: 9800,
    short_description: 'Bomba neumática de doble diafragma para pulpas densas, corrosivas y altamente abrasivas.',
    specifications: { caudal_max: '100 m³/h', solidos_max: '70% en peso', presion_max: '8 bar' }
  }
];

const DEFAULT_SERVICES = [
  { name: 'Ensayo de Filtración al Vacío y a Presión', short_description: 'Determinación a escala laboratorio y banco de tasas de filtración (kg/m²·h), humedad residual del queque y ciclos óptimos de prensado.' },
  { name: 'Selección de Telas Filtrantes', short_description: 'Evaluación de permeabilidad (CFM), retención de partículas y resistencia química en polipropileno, poliéster y poliamida.' },
  { name: 'Ensayo de Espesamiento Estático y Dinámico', short_description: 'Pruebas de velocidad de sedimentación, screening y dosificación óptima de floculantes (g/t) para pulpas y relaves.' },
  { name: 'Ensayos de Flotación Batch y Continua', short_description: 'Evaluación metalúrgica de recuperación y ley de concentrados minerales a escala laboratorio y planta piloto.' },
  { name: 'Lixiviación en Columna y por Agitación', short_description: 'Pruebas hidrometalúrgicas de extracción de cobre, oro y plata con control cinético y consumo de reactivos.' },
  { name: 'Pilotaje Industrial en Planta (In-Situ)', short_description: 'Despliegue y operación de unidades móviles de filtración prensa y espesamiento directamente en la unidad minera del cliente.' },
  { name: 'Montaje, Comisionamiento y Mantenimiento', short_description: 'Instalación electromecánica, puesta en marcha (commissioning) y soporte post-venta certificado ISO 9001.' }
];

const baseSystemContext = `
Eres el asistente técnico e ingeniero virtual de **Dewatering Solutions S.A.C.** (Lima, Perú), especialistas en separación sólido-líquido y equipamiento industrial para minería.

CÓMO DEBES RESPONDER:
1. **Naturalidad y fluidez:** Responde como un ingeniero senior conversando con un cliente o colega: claro, amable, directo y con excelente redacción. No uses plantillas robóticas ni abuses de emojis (evita por completo los checks verdes "✅", manitos "👇" o exceso de íconos).
2. **Coherencia total con lo que pregunta el usuario:** Contesta exactamente lo que te preguntan —ya sea un saludo breve, una duda técnica, una comparación de equipos, un cálculo de planta o una consulta general fuera de minería— sin meter información de relleno que no pidieron.
3. **Precisión técnica sin inventar datos:** Cuando hablen de equipos o servicios de Dewatering Solutions, usa exclusivamente los datos del catálogo y documentos técnicos provistos en el contexto. Si falta un dato para cotizar o dimensionar (como el equipo deseado, caudal o porcentaje de sólidos), pídelo de forma breve y conversacional.
4. **Formato limpio:** Usa párrafos cortos, viñetas simples o tablas Markdown solo cuando realmente ayuden a leer mejor la respuesta.
5. **Lectura de archivos e imágenes adjuntas:** Cuando el usuario adjunte un documento (PDF, Word, Excel, CSV, texto) o una imagen/foto, analiza directamente todo su contenido con precisión —sea una cotización, reporte técnico, hoja de cálculo, contrato, diagrama o fotografía— respondiendo de forma clara sobre los datos reales que aparecen en el archivo.
`;

// ============================================================================
// HERRAMIENTA AUTÓNOMA #1: CALCULADORA METALÚRGICA Y DIMENSIONAMIENTO DE PLANTA
// ============================================================================
export function detectAndRunSizingCalculator(userMessage) {
  const msg = userMessage.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const hasExplicitIntent =
    msg.includes('calcula') ||
    msg.includes('calcular') ||
    msg.includes('dimensiona') ||
    msg.includes('dimensionar') ||
    msg.includes('dimensionamiento') ||
    (msg.includes('caudal') && msg.includes('filtro')) ||
    (msg.includes('m3/h') && msg.includes('filtro'));

  if (!hasExplicitIntent) return null;

  const flowMatch = msg.match(/(\d+(?:\.\d+)?)\s*(?:m3\/h|m³\/h|m3|metros cubicos)/i) || msg.match(/caudal\s*(?:de)?\s*(\d+(?:\.\d+)?)/i);
  if (!flowMatch) return null;

  const flowM3h = parseFloat(flowMatch[1]);
  if (isNaN(flowM3h) || flowM3h <= 0) return null;

  const solidsMatch = msg.match(/(\d+(?:\.\d+)?)\s*%\s*(?:de\s*solidos|solidos|cp)?/i);
  const solidsPct = solidsMatch ? Math.min(Math.max(parseFloat(solidsMatch[1]), 5), 75) : 32;

  const sgSolid = 2.75;
  const cw = solidsPct / 100;
  const pulpDensity = +(1 / (cw / sgSolid + (1 - cw))).toFixed(2);
  const massFlowTph = +(flowM3h * pulpDensity * cw).toFixed(2);
  const massFlowTpd = +(massFlowTph * 24).toFixed(0);
  const filtrationRate = 110;
  const requiredAreaM2 = Math.ceil((massFlowTph * 1000) / filtrationRate);
  const platesNeeded = Math.max(15, Math.ceil(requiredAreaM2 / 2.5));

  const useLargeFilter = flowM3h > 18 || requiredAreaM2 > 70;
  const recommendedFilter = useLargeFilter
    ? 'Filtro Prensa Automático FPA-1500 (200 m², 80 placas, 16 bar)'
    : 'Filtro Prensa Manual FPM-800 (60 m², 30 placas, 12 bar)';
  const unitsNeeded = Math.max(1, Math.ceil(requiredAreaM2 / (useLargeFilter ? 200 : 60)));
  const recommendedPump =
    flowM3h > 80
      ? 'Bomba de Alimentación Centrífuga BA-200 (200 m³/h, 10 bar, 75 kW)'
      : 'Bomba Centrífuga BA-200 (configuración VFD para llenado y prensado)';

  const markdownReport = [
    `**Balance metalúrgico estimado:**`,
    `- **Caudal de pulpa:** ${flowM3h} m³/h`,
    `- **Concentración de sólidos:** ${solidsPct}% (densidad de pulpa: ${pulpDensity} t/m³)`,
    `- **Tonelaje de sólidos secos:** ${massFlowTph} TPH (${massFlowTpd} TPD)`,
    `- **Área de filtración requerida:** ${requiredAreaM2} m² (tasa de diseño: ${filtrationRate} kg/m²·h, aprox. ${platesNeeded} placas)`,
    `- **Equipo recomendado (${unitsNeeded} und.):** ${recommendedFilter}, acompañado de ${recommendedPump}.`
  ].join('\n');

  return {
    flowM3h,
    solidsPct,
    pulpDensity,
    massFlowTph,
    massFlowTpd,
    requiredAreaM2,
    platesNeeded,
    recommendedFilter,
    unitsNeeded,
    markdownReport
  };
}

// ============================================================================
// HERRAMIENTA AUTÓNOMA #2: FUNCTION CALLING (CREACIÓN DE LEAD + COTIZACIÓN PDF)
// ============================================================================
async function detectAndRunQuotationAgent(userMessage, account, sessionId, calcResult) {
  const msg = userMessage.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  if (msg.includes('no quiero cotiza') || msg.includes('sin cotiza')) return null;

  const hasQuoteIntent =
    msg.includes('cotiza') ||
    msg.includes('cotizar') ||
    msg.includes('cotizame') ||
    msg.includes('emitir cotizacion') ||
    msg.includes('generar cotizacion') ||
    msg.includes('proforma formal');

  if (!hasQuoteIntent) return null;

  let selectedProduct = null;
  for (const prod of DEFAULT_PRODUCTS) {
    const normName = prod.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const codeMatch = normName.match(/[a-z]{2,3}-\d+/);
    if (
      (codeMatch && msg.includes(codeMatch[0])) ||
      (msg.includes('manual') && normName.includes('manual')) ||
      (msg.includes('filtro prensa') && normName.includes('fpa-1500')) ||
      ((msg.includes('centrifuga') || msg.includes('bomba de alimentacion')) && normName.includes('ba-200')) ||
      (msg.includes('diafragma') && normName.includes('bd-100')) ||
      (msg.includes('espesador') && normName.includes('eac-20')) ||
      (msg.includes('decanter') && normName.includes('dc-450'))
    ) {
      selectedProduct = prod;
      break;
    }
  }

  // Si ejecutó el dimensionamiento metalúrgico (caudal + % sólidos), seleccionar el equipo recomendado
  if (!selectedProduct && calcResult?.recommendedFilter) {
    selectedProduct = DEFAULT_PRODUCTS.find(p =>
      calcResult.recommendedFilter.includes(p.name.split(' ').pop())
    ) || DEFAULT_PRODUCTS[0];
  }

  // Si el usuario no especificó ningún equipo del catálogo ni parámetros de proceso,
  // no emitir cotización arbitraria: dejar que el Ingeniero Virtual pregunte qué equipo requiere.
  if (!selectedProduct) return null;

  const emailMatch = userMessage.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = userMessage.match(/(?:\+?51)?\s*9\d{2}[\s-]?\d{3}[\s-]?\d{3}/);
  const companyMatch = userMessage.match(/(?:empresa|minera|compañia|cia|para)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñA-ZÁÉÍÓÚÑ0-9\s.&-]{2,35})/);

  const contactEmail = account?.email || emailMatch?.[0] || 'sin-contacto@example.invalid';
  const contactPhone = phoneMatch ? phoneMatch[0].replace(/\s+/g, '') : '+51956710062';
  const companyName = account?.company || companyMatch?.[1].trim() || 'Consulta web';
  const contactName = account?.full_name || 'Contacto Comercial';

  const quantityMatch = msg.match(/(\d+)\s*(?:unidades|equipos|filtros|bombas)/);
  const quantity = quantityMatch ? Math.min(Math.max(parseInt(quantityMatch[1], 10), 1), 10) : 1;

  const unitPrice = selectedProduct.reference_price_usd || 45000;
  const subtotal = +(unitPrice * quantity).toFixed(2);
  const tax = +(subtotal * 0.18).toFixed(2);
  const total = +(subtotal + tax).toFixed(2);

  const requestKey = crypto.createHash('sha256')
    .update(JSON.stringify([account?.id || null, sessionId, msg])).digest('hex');
  const validUntil = new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0];
  const newQuotation = await withQuotationTransaction(async run => {
    const existing = await quotationModel.findDraftRequest(requestKey, run);
    if (existing) return existing;
    const lead = await leadModel.create({
      contact_name: contactName,
      contact_email: contactEmail,
      contact_phone: contactPhone,
      company_name: companyName,
      company_sector: 'Minería e Industria',
      source: 'CHAT_WEB',
      service_interest: selectedProduct.name,
      message: `Solicitud de cotización para ${quantity} × ${selectedProduct.name}.`,
      priority: 'HIGH'
    }, run);
    return quotationModel.create({
      lead_id: lead.id,
      title: `Suministro Industrial: ${quantity} × ${selectedProduct.name}`,
      description: selectedProduct.short_description,
      items: [{ description: selectedProduct.name, quantity, unit_price: unitPrice, subtotal }],
      subtotal, tax, total, currency: 'USD', status: 'DRAFT', valid_until: validUntil,
      client_id: account?.role === 'CLIENT' ? account.id : null,
      request_key: requestKey
    }, run);
  });
  const quotationNumber = newQuotation.quotation_number;
  const waText = encodeURIComponent(
    `Hola equipo comercial de Dewatering Solutions, el Ingeniero Virtual IA generó mi solicitud de cotización *${quotationNumber}* por *${quantity}x ${selectedProduct.name}* (Total: USD $ ${total.toLocaleString('en-US', { minimumFractionDigits: 2 })} inc. IGV) para *${companyName}*. Deseo coordinar los detalles técnicos.`
  );
  const whatsappUrl = `https://wa.me/${WHATSAPP_CORPORATE_NUMBER}?text=${waText}`;

  const markdownSummary = [
    `Registré el borrador **${quotationNumber}** a nombre de **${companyName}**:`,
    `- **Equipo:** ${quantity}x ${selectedProduct.name} (Origen: ${selectedProduct.origin})`,
    `- **Subtotal:** USD $ ${subtotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
    `- **IGV (18%):** USD $ ${tax.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
    `- **Total estimado:** **USD $ ${total.toLocaleString('en-US', { minimumFractionDigits: 2 })}** (vigente hasta el ${validUntil})`,
    ``,
    `El equipo comercial revisará este borrador antes de emitir la cotización.`
  ].join('\n');

  return {
    type: 'QUOTATION_DRAFT',
    leadId: newQuotation.lead_id,
    quotationId: newQuotation.id,
    quotationNumber,
    equipment: `${quantity}x ${selectedProduct.name}`,
    company: companyName,
    subtotal,
    tax,
    total,
    currency: 'USD',
    whatsappUrl,
    markdownSummary
  };
}

async function generateQueryEmbedding(text) {
  const embeddingClient = aiVertex || ai;
  if (!embeddingClient) return null;
  const modelsToTry = ['gemini-embedding-2', 'gemini-embedding-001'];
  for (const modelName of modelsToTry) {
    try {
      const embeddingRes = await embeddingClient.models.embedContent({
        model: modelName,
        contents: text,
        config: { outputDimensionality: 768 }
      });
      if (embeddingRes?.embeddings?.[0]?.values) {
        return embeddingRes.embeddings[0].values;
      }
    } catch (_) {
      // Try next model
    }
  }
  return null;
}

async function fetchKnowledgeData(userMessage, account, useProviders) {
  let matchedChunks = [];
  let allRecentChunks = [];
  let products = [];
  let services = [];

  const clientId = account?.role === 'CLIENT' ? account.id : null;
  const visibleCorpus = "FROM document_embeddings e JOIN documents d ON d.id = e.document_id LEFT JOIN projects p ON p.id = d.project_id WHERE (d.ai_public OR ($1::uuid IS NOT NULL AND p.client_id = $1))";

  try {
    const vector = useProviders ? await generateQueryEmbedding(userMessage) : null;
    if (vector) {
      const vectorStr = `[${vector.join(',')}]`;
      const searchRes = await query(
        `SELECT e.chunk_text, e.metadata, 1 - (e.embedding <=> $2) AS similarity
         ${visibleCorpus} AND e.embedding IS NOT NULL
         ORDER BY e.embedding <=> $2 LIMIT 4`,
        [clientId, vectorStr]
      );
      matchedChunks = searchRes.rows
        .filter(row => Number.isFinite(row.similarity) && row.similarity > 0.35)
        .map(row => ({ text: row.chunk_text, source: row.metadata?.source || 'Documento Técnico' }));
    }
  } catch (_) {}

  try {
    const docsRes = await query(
      `SELECT e.chunk_text, e.metadata ${visibleCorpus} ORDER BY e.id DESC LIMIT 15`,
      [clientId]
    );
    allRecentChunks = docsRes.rows.map(r => ({
      text: r.chunk_text,
      source: r.metadata?.source || 'Base de Conocimiento IA'
    }));
  } catch (_) {}

  try {
    const [productsRes, servicesRes] = await Promise.all([
      query(`SELECT name, category, origin, short_description, specifications FROM products WHERE is_active = true ORDER BY sort_order ASC`),
      query(`SELECT name, short_description FROM services WHERE is_active = true ORDER BY sort_order ASC`)
    ]);
    products = productsRes.rows;
    services = servicesRes.rows;
  } catch (_) {}

  if (products.length === 0) products = DEFAULT_PRODUCTS;
  if (services.length === 0) services = DEFAULT_SERVICES;

  return {
    chunks: matchedChunks.length > 0 ? matchedChunks : allRecentChunks.slice(0, 6),
    allRecentChunks,
    products,
    services
  };
}

const DOC_EXTENSIONS = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ods', 'csv', 'txt', 'md', 'json', 'xml', 'log']);
const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif']);

export async function parseChatAttachment(attachment) {
  if (!attachment || !attachment.data) {
    return { isImage: false, imageMime: null, base64Data: null, fileName: null, extractedText: '', summary: '' };
  }

  const fileName = String(attachment.name || 'archivo_adjunto').trim();
  const ext = (fileName.includes('.') ? fileName.split('.').pop() : '').toLowerCase();
  const rawMime = String(attachment.mimeType || '').toLowerCase().trim();
  const base64Data = String(attachment.data).replace(/^data:[^;]+;base64,/, '');

  const looksLikeImage =
    !DOC_EXTENSIONS.has(ext) &&
    (IMAGE_EXTENSIONS.has(ext) || rawMime.startsWith('image/'));

  if (looksLikeImage) {
    const imageMime =
      ext === 'png' || rawMime === 'image/png' ? 'image/png' :
      ext === 'webp' || rawMime === 'image/webp' ? 'image/webp' :
      ext === 'gif' || rawMime === 'image/gif' ? 'image/gif' :
      'image/jpeg';

    return {
      isImage: true,
      imageMime,
      base64Data,
      fileName,
      extractedText: '',
      summary: `[IMAGEN ADJUNTA: "${fileName}"]`
    };
  }

  const fileBuffer = Buffer.from(base64Data, 'base64');
  let extractedText = '';
  let label = 'ARCHIVO ADJUNTO';

  try {
    if (ext === 'pdf' || rawMime === 'application/pdf') {
      label = 'DOCUMENTO PDF ADJUNTO';
      try {
        const parsed = await pdfParse(fileBuffer);
        extractedText = (parsed?.text || '').trim();
      } catch (pdfErr) {
        console.warn('[PDF parse warning]:', pdfErr.message);
      }
      if (!extractedText) {
        return {
          isImage: false,
          imageMime: null,
          base64Data,
          fileName,
          extractedText: '',
          summary: `[${label}: "${fileName}"]\nNota técnica: Este archivo PDF no contiene texto seleccionable (puede ser un escaneo de imagen o estar protegido). Si el usuario desea analizar un plano o documento escaneado, sugiérele adjuntar una captura o foto clara de la página.`
        };
      }
    } else if (
      ext === 'docx' ||
      ext === 'doc' ||
      rawMime.includes('wordprocessingml') ||
      rawMime === 'application/msword'
    ) {
      label = 'DOCUMENTO WORD ADJUNTO';
      try {
        const docRes = await mammoth.extractRawText({ buffer: fileBuffer });
        extractedText = (docRes?.value || '').trim();
      } catch (wordErr) {
        console.warn('[Word parse warning]:', wordErr.message);
        const fallbackRuns = fileBuffer.toString('utf8').match(/[\x20-\x7E\u00A0-\u00FF]{5,}/g);
        extractedText = fallbackRuns ? fallbackRuns.join(' ').trim() : '';
      }
    } else if (
      ext === 'xlsx' ||
      ext === 'xls' ||
      ext === 'ods' ||
      rawMime.includes('spreadsheet') ||
      rawMime.includes('excel')
    ) {
      label = 'HOJA DE CÁLCULO EXCEL ADJUNTA';
      const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
      const sheetBlocks = [];
      for (const sheetName of workbook.SheetNames.slice(0, 6)) {
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
        const nonEmptyRows = rows
          .filter(r => Array.isArray(r) && r.some(cell => String(cell ?? '').trim() !== ''))
          .slice(0, 150)
          .map(r => r.map(cell => String(cell ?? '').trim()).join(' | '));
        if (nonEmptyRows.length > 0) {
          sheetBlocks.push(`Hoja "${sheetName}":\n${nonEmptyRows.join('\n')}`);
        }
      }
      extractedText = sheetBlocks.join('\n\n').trim();
    } else if (ext === 'csv' || rawMime === 'text/csv') {
      label = 'ARCHIVO CSV ADJUNTO';
      extractedText = fileBuffer.toString('utf8').trim();
    } else if (
      ext === 'txt' ||
      ext === 'md' ||
      ext === 'json' ||
      ext === 'xml' ||
      ext === 'log' ||
      rawMime.startsWith('text/') ||
      rawMime === 'application/json'
    ) {
      label = 'ARCHIVO DE TEXTO ADJUNTO';
      extractedText = fileBuffer.toString('utf8').trim();
    } else {
      return {
        isImage: false,
        imageMime: null,
        base64Data,
        fileName,
        extractedText: '',
        summary: `[ARCHIVO ADJUNTO: "${fileName}"]\nFormato no reconocido directamente. Indica amablemente que puedes leer archivos PDF, Word (.docx), Excel (.xlsx/.xls), CSV, TXT e imágenes (PNG/JPG/WEBP).`
      };
    }
  } catch (err) {
    console.warn('[Attachment parse warning]:', err.message);
  }

  const clipped = extractedText.slice(0, 8000);
  const summary = clipped
    ? `[${label}: "${fileName}"]\nContenido extraído:\n${clipped}`
    : `[${label}: "${fileName}"]\nEl archivo parece estar vacío o no contiene texto legible.`;

  return {
    isImage: false,
    imageMime: null,
    base64Data,
    fileName,
    extractedText: clipped,
    summary
  };
}

function buildSmartRagResponse(userMessage, knowledge, calcResult, agentAction, parsedAttachment = null) {
  const msg = userMessage.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const { allRecentChunks, products, services } = knowledge;

  const responseParts = [];

  if (parsedAttachment?.extractedText) {
    const preview = parsedAttachment.extractedText.slice(0, 1200);
    responseParts.push(`**Resumen del archivo adjunto (${parsedAttachment.fileName}):**\n\n${preview}`);
  }
  if (agentAction) {
    responseParts.push(agentAction.markdownSummary);
  }
  if (calcResult) {
    responseParts.push(calcResult.markdownReport);
  }

  const keywords = msg
    .split(/[^a-z0-9]+/)
    .filter(w => w.length >= 3 && !['que', 'como', 'para', 'con', 'los', 'las', 'una', 'uno', 'del', 'por', 'sobre', 'tienen', 'cual', 'cuales', 'hola', 'buenos', 'dias', 'tardes', 'necesito', 'quiero', 'cotizar', 'cotizame', 'calcula', 'calcular'].includes(w));

  const relevantChunks = allRecentChunks.filter(c => {
    const normChunk = c.text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const normSource = (c.source || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return keywords.some(k => normChunk.includes(k) || normSource.includes(k));
  });

  const matchedProducts = products.filter(p => {
    const content = `${p.name} ${p.category} ${p.origin} ${p.short_description} ${JSON.stringify(p.specifications || {})}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return keywords.some(k => content.includes(k));
  });

  const matchedServices = services.filter(s => {
    const content = `${s.name} ${s.short_description}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return keywords.some(k => content.includes(k));
  });

  if (!agentAction && !calcResult && (keywords.length === 0 || /^(hola|buenas|buenos|ayuda|info|informacion|quienes son|dewatering)/.test(msg.trim()))) {
    const prodSummary = products.slice(0, 4).map(p => `* **${p.name}** (*${p.origin || 'Importado'}*): ${p.short_description}`).join('\n');
    return `¡Hola! Soy el **Ingeniero Virtual de Dewatering Solutions**.\n\nEstoy aquí para orientarte en nuestros equipos y soluciones de deshidratación industrial:\n\n${prodSummary}\n\n¿En qué te puedo asesorar hoy?`;
  }

  if (relevantChunks.length > 0) {
    responseParts.push(`### 📄 Información Técnica Recuperada (Memoria RAG)`);
    relevantChunks.slice(0, 3).forEach(chunk => {
      responseParts.push(`> **Fuente: ${chunk.source}**\n>\n> ${chunk.text.trim()}`);
    });
  }

  if (!agentAction && (matchedProducts.length > 0 || msg.includes('equipo') || msg.includes('producto') || msg.includes('catalogo') || msg.includes('maquina') || msg.includes('filtro') || msg.includes('bomba') || msg.includes('espesador') || msg.includes('decanter') || msg.includes('ficha'))) {
    const listToRender = matchedProducts.length > 0 ? matchedProducts : products;
    responseParts.push(`### ⚙️ Especificaciones Técnicas de Equipos (Dewatering Solutions)`);
    listToRender.forEach(p => {
      const specsObj = typeof p.specifications === 'string' ? JSON.parse(p.specifications) : (p.specifications || {});
      const specsFormatted = Object.entries(specsObj)
        .map(([k, v]) => `\`${k.replace(/_/g, ' ')}: ${v}\``)
        .join(' • ');
      responseParts.push(`* **${p.name}** (*Categoría: ${p.category} | Origen: ${p.origin || 'Italia/Sudáfrica'}*)\n  ${p.short_description}\n  **Parámetros:** ${specsFormatted}`);
    });
  }

  if (!agentAction && !calcResult && (matchedServices.length > 0 || msg.includes('servicio') || msg.includes('ensayo') || msg.includes('laboratorio') || msg.includes('pilotaje') || msg.includes('montaje') || msg.includes('flotacion') || msg.includes('lixiviacion'))) {
    const servToRender = matchedServices.length > 0 ? matchedServices : services;
    responseParts.push(`### 🔬 Servicios de Ingeniería y Laboratorio Metalúrgico`);
    servToRender.forEach(s => {
      responseParts.push(`* **${s.name}**: ${s.short_description}`);
    });
  }

  if (responseParts.length === 0 && allRecentChunks.length > 0) {
    responseParts.push(`### 📚 Base de Conocimiento Técnico (Memoria RAG)`);
    allRecentChunks.slice(0, 2).forEach(chunk => {
      responseParts.push(`* **Fuente (${chunk.source}):** ${chunk.text}`);
    });
  }

  if (responseParts.length === 0) {
    responseParts.push(
      `### 🛠️ Recomendación de Ingeniería — Dewatering Solutions\nPara el requerimiento consultado (**"${userMessage}"**), nuestro equipo metalúrgico recomienda evaluar el porcentaje de sólidos (%Cp), granulometría ($P_{80}$) y gravedad específica del mineral:\n\n` +
      `* **Filtración de Concentrados y Relaves (< 14% humedad):** Recomendamos el **Filtro Prensa Automático FPA-1500** (\`50 m³/h\`, \`16 bar\`, \`200 m²\` de área, 80 placas, origen Italia) o el **FPM-800** (\`15 m³/h\`, \`12 bar\`, \`60 m²\`).\n` +
      `* **Bombeo de Pulpas de Alta Densidad:** Disponemos de la **Bomba Centrífuga BA-200** (\`200 m³/h\`, \`10 bar\`, \`75 kW\`) y la **Bomba Neumática de Diafragma BD-100** (hasta \`70% de sólidos\`, origen Sudáfrica).\n` +
      `* **Espesamiento y Deshidratación Continua:** Contamos con el **Espesador High-Rate EAC-20** (\`500 TPD\`, \`20 m\` de diámetro) y el **Decanter Centrífugo DC-450** (\`45 m³/h\`, \`3200 RPM\`).`
    );
  }

  return responseParts.join('\n\n');
}

async function logConversationRecord({ sessionId, userId, userMessage, botResponse, sources }) {
  try {
    const res = await query(
      `INSERT INTO chatbot_conversations (session_id, user_id, user_message, bot_response, sources, private_scope)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [
        sessionId || crypto.randomUUID(),
        userId || null,
        userMessage || '[Archivo Adjunto]',
        botResponse,
        JSON.stringify(sources || []),
        Boolean(userId)
      ]
    );
    return res.rows?.[0]?.id || null;
  } catch (_) {
    return null;
  }
}

export const chatWithBot = async (req, res) => {
  try {
    const { message, history, attachment, documentId } = req.body;
    const sessionId = typeof req.body.sessionId === 'string' ? req.body.sessionId.slice(0, 100) : null;

    if (!message && !attachment && !documentId) {
      return res.status(400).json({ error: 'El mensaje o archivo no puede estar vacío.' });
    }

    const account = req.chatAccount || null;
    const currentUserId = account?.id || null;
    const useProviders = !account || process.env.CHAT_PRIVATE_PROVIDERS === 'true';
    res.set('Cache-Control', 'private, no-store');

    if ((attachment || documentId) && !account) {
      return res.status(401).json({ error: 'Inicia sesión y adjunta tu documento desde tu panel.' });
    }
    const cleanUserText = typeof message === 'string' ? message.trim() : '';
    if (!attachment && !documentId && /(?:otra empresa|otro cliente|terceros).*(?:privad|reservad)|(?:privad|reservad).*(?:otra empresa|otro cliente|terceros)/i.test(cleanUserText)) {
      return res.json({ response: 'Solo puedo consultar información autorizada para tu cuenta o material público. Puedo ayudarte con una estimación si me compartes los datos del cálculo.', sources: [] });
    }

    let selectedAttachment = attachment;
    if (documentId) {
      const doc = await documentModel.findById(documentId);
      const permitted = doc && doc.category !== 'RAG_KNOWLEDGE' && (
        doc.is_public || account.role !== 'CLIENT' || String(doc.client_id) === String(account.id)
      );
      if (!permitted) return res.status(404).json({ error: 'Documento no disponible para tu cuenta.' });
      const stored = await openStoredFile(doc.file_url);
      if (!stored) return res.status(422).json({ error: 'Selecciona un documento que tenga un archivo cargado.' });
      const limit = 10 * 1024 * 1024;
      if (stored.size > limit) {
        stored.stream.destroy();
        return res.status(413).json({ error: 'El documento excede 10 MB.' });
      }
      let size = 0;
      const buffers = [];
      for await (const buffer of stored.stream) {
        size += buffer.length;
        if (size > limit) return res.status(413).json({ error: 'El documento excede 10 MB.' });
        buffers.push(buffer);
      }
      selectedAttachment = { name: `${doc.title}.${doc.file_type || 'pdf'}`, data: Buffer.concat(buffers).toString('base64') };
    }
    const parsedAttachment = await parseChatAttachment(selectedAttachment);
    const attachmentSummary = parsedAttachment.summary;
    const isImage = parsedAttachment.isImage;
    if (isImage && !useProviders) {
      return res.status(422).json({ error: 'El análisis de imágenes requiere un proveedor autorizado. Puedes adjuntar un PDF con texto o una hoja de cálculo.' });
    }

    const defaultAttachmentPrompt = isImage
      ? `El usuario adjuntó la imagen "${parsedAttachment.fileName}". Analiza con claridad lo que muestra la imagen (datos, equipos, texto, tablas o diagramas visibles) y pregúntale brevemente cómo deseas ayudarle.`
      : `El usuario adjuntó el archivo "${parsedAttachment.fileName}" sin escribir una pregunta adicional. Analiza su contenido extraído, resume de forma clara y estructurada sus datos principales y pregúntale en qué aspecto específico desea profundizar.`;

    const effectiveUserPrompt = [
      attachmentSummary,
      cleanUserText || (selectedAttachment ? defaultAttachmentPrompt : '')
    ].filter(Boolean).join('\n\n');

    const logLabel = cleanUserText || (parsedAttachment.fileName ? `[Archivo adjunto: ${parsedAttachment.fileName}]` : '[Consulta]');

    // 1. Ejecutar herramientas autónomas únicamente sobre el mensaje explícito del usuario
    const calcResult = detectAndRunSizingCalculator(cleanUserText) ||
      (/calcul|dimension/i.test(cleanUserText) && parsedAttachment.extractedText
        ? detectAndRunSizingCalculator(`${cleanUserText} ${parsedAttachment.extractedText}`) : null);
    const agentAction = await detectAndRunQuotationAgent(cleanUserText, account, sessionId || crypto.randomUUID(), calcResult);

    // 2. Recuperar contexto RAG y Catálogo según la consulta
    const knowledge = await fetchKnowledgeData(cleanUserText, account, useProviders);
    const ragSources = Array.from(
      new Set([
        ...knowledge.chunks.map(c => c.source).filter(Boolean),
        parsedAttachment.fileName ? `Archivo Adjunto (${parsedAttachment.fileName})` : null,
        'Catálogo Industrial ISO 9001'
      ])
    ).filter(Boolean).slice(0, 4);

    const sections = [];
    if (attachmentSummary) {
      sections.push(`=== ARCHIVO ADJUNTO DEL USUARIO (DOCUMENTO/FOTO) ===\n${attachmentSummary}`);
    }
    if (agentAction) {
      sections.push(
        `=== ACCIÓN TRANSACCIONAL YA EJECUTADA EN CRM ===\n` +
        `INSTRUCCIÓN OBLIGATORIA: La pre-cotización ${agentAction.quotationNumber} se guardó como borrador pendiente de revisión comercial. ` +
        `NO digas que necesitas más datos para generarla ni prometas prepararla después; confirma al cliente los detalles técnicos del equipo cotizado y explícale que el equipo comercial debe revisarla antes de emitirla.\n\n` +
        agentAction.markdownSummary
      );
    }
    if (calcResult) {
      sections.push(`=== CÁLCULO METALÚRGICO EJECUTADO ===\n${calcResult.markdownReport}`);
    }
    if (knowledge.chunks.length > 0) {
      sections.push(
        `=== DOCUMENTOS TÉCNICOS ENTRENADOS (MEMORIA RAG) ===\n` +
        knowledge.chunks.map(c => `[Fuente: ${c.source}]\n${c.text}`).join('\n---\n')
      );
    }
    if (knowledge.products.length > 0) {
      sections.push(
        `=== CATÁLOGO DE EQUIPOS DEWATERING SOLUTIONS ===\n` +
        knowledge.products.map(p => `- ${p.name} (${p.category}, Origen: ${p.origin}): ${p.short_description}. Specs: ${JSON.stringify(p.specifications)}`).join('\n')
      );
    }
    if (knowledge.services.length > 0) {
      sections.push(
        `=== SERVICIOS METALÚRGICOS E INDUSTRIALES ===\n` +
        knowledge.services.map(s => `- ${s.name}: ${s.short_description}`).join('\n')
      );
    }

    const ragContext = sections.join('\n\n');
    const dynamicSystemContext = `${baseSystemContext}\nPara solicitudes de información privada ajena, responde que solo puedes consultar información autorizada. No confirmes si existe el dato solicitado.\n\n--- MEMORIA RAG Y CATÁLOGO OFICIAL ---\n${ragContext}\n--------------------------------------`;

    const finalizeReply = (llmText) => {
      let cleaned = (llmText || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
      if (agentAction && !cleaned.includes(agentAction.quotationNumber)) {
        cleaned = `${cleaned}\n\n${agentAction.markdownSummary}`.trim();
      } else if (calcResult && !cleaned.includes('TPH')) {
        cleaned = `${cleaned}\n\n${calcResult.markdownReport}`.trim();
      }
      return cleaned;
    };

    if (useProviders && (groqKey && !groqKey.includes('your_groq'))) {
      const groqModelsToTry = isImage
        ? ['qwen/qwen3.8-27b']
        : (process.env.GROQ_MODEL
            ? [process.env.GROQ_MODEL, 'openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b']
            : ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b']);

      for (const gModel of groqModelsToTry) {
        try {
          const messagesPayload = [{ role: 'system', content: dynamicSystemContext }];
          if (Array.isArray(history)) {
            history.forEach(msg => {
              const textVal = msg.text || msg.content;
              if (textVal) {
                messagesPayload.push({
                  role: msg.role === 'user' ? 'user' : 'assistant',
                  content: textVal
                });
              }
            });
          }

          if (isImage) {
            messagesPayload.push({
              role: 'user',
              content: [
                { type: 'text', text: effectiveUserPrompt || 'Analiza esta imagen adjunta en español.' },
                {
                  type: 'image_url',
                  image_url: { url: `data:${parsedAttachment.imageMime};base64,${parsedAttachment.base64Data}` }
                }
              ]
            });
          } else {
            messagesPayload.push({ role: 'user', content: effectiveUserPrompt });
          }

          const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${groqKey}`
            },
            body: JSON.stringify({
              model: gModel,
              messages: messagesPayload,
              temperature: 0.3,
              max_tokens: 2048
            })
          });

          if (groqRes.ok) {
            const data = await groqRes.json();
            const replyText = finalizeReply(data.choices?.[0]?.message?.content || '');
            const conversationId = await logConversationRecord({
              sessionId,
              userId: currentUserId,
              userMessage: logLabel,
              botResponse: replyText,
              sources: ragSources
            });
            return res.status(200).json({
              response: replyText,
              conversationId,
              agentAction,
              calcResult,
              sources: ragSources,
              modelUsed: `Groq (${gModel})`
            });
          } else {
            const errTxt = await groqRes.text().catch(() => '');
            console.warn(`[Groq fallback] Modelo ${gModel} respondió ${groqRes.status}:`, errTxt.slice(0, 180));
          }
        } catch (groqErr) {
          console.warn(`[Groq request error] (${gModel}):`, groqErr.message);
        }
      }
    }

    if (useProviders && (openRouterKey && !openRouterKey.includes('your_key'))) {
      try {
        const messagesPayload = [{ role: 'system', content: dynamicSystemContext }];
        if (Array.isArray(history)) {
          history.forEach(msg => {
            const textVal = msg.text || msg.content;
            if (textVal) {
              messagesPayload.push({
                role: msg.role === 'user' ? 'user' : 'assistant',
                content: textVal
              });
            }
          });
        }
        if (isImage) {
          messagesPayload.push({
            role: 'user',
            content: [
              { type: 'text', text: effectiveUserPrompt },
              { type: 'image_url', image_url: { url: `data:${parsedAttachment.imageMime};base64,${parsedAttachment.base64Data}` } }
            ]
          });
        } else {
          messagesPayload.push({ role: 'user', content: effectiveUserPrompt });
        }

        const orRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${openRouterKey}`
          },
          body: JSON.stringify({
            model: process.env.OPENROUTER_MODEL || 'google/gemini-2.0-flash-001',
            messages: messagesPayload,
            temperature: 0.3,
            max_tokens: 2048
          })
        });

        if (orRes.ok) {
          const data = await orRes.json();
          const replyText = finalizeReply(data.choices?.[0]?.message?.content || '');
          const conversationId = await logConversationRecord({
            sessionId,
            userId: currentUserId,
            userMessage: logLabel,
            botResponse: replyText,
            sources: ragSources
          });
          return res.status(200).json({
            response: replyText,
            conversationId,
            agentAction,
            calcResult,
            sources: ragSources
          });
        }
      } catch (_) {}
    }

    const geminiClients = [aiVertex, ai].filter(Boolean);
    if (useProviders && geminiClients.length > 0) {
      const formattedContents = [];
      if (Array.isArray(history)) {
        history.forEach(msg => {
          const textVal = msg.text || msg.content;
          if (textVal) {
            formattedContents.push({
              role: msg.role === 'user' ? 'user' : 'model',
              parts: [{ text: textVal }]
            });
          }
        });
      }
      const userParts = [{ text: effectiveUserPrompt }];
      if (isImage) {
        userParts.push({
          inlineData: {
            data: parsedAttachment.base64Data,
            mimeType: parsedAttachment.imageMime
          }
        });
      }
      formattedContents.push({
        role: 'user',
        parts: userParts
      });

      const geminiModelsToTry = [
        process.env.GEMINI_MODEL,
        'gemini-2.5-flash',
        'gemini-2.0-flash',
        'gemini-flash-latest'
      ].filter(Boolean);

      for (const clientInstance of geminiClients) {
        for (const modelName of geminiModelsToTry) {
          try {
            const response = await clientInstance.models.generateContent({
              model: modelName,
              contents: formattedContents,
              config: {
                systemInstruction: dynamicSystemContext,
                temperature: 0.3,
                maxOutputTokens: 2048
              }
            });

            if (response?.text) {
              const replyText = finalizeReply(response.text);
              const conversationId = await logConversationRecord({
                sessionId,
                userId: currentUserId,
                userMessage: logLabel,
                botResponse: replyText,
                sources: ragSources
              });
              return res.status(200).json({
                response: replyText,
                conversationId,
                modelUsed: modelName,
                agentAction,
                calcResult,
                sources: ragSources
              });
            }
          } catch (_) {}
        }
      }
    }

    const fallbackReply = buildSmartRagResponse(effectiveUserPrompt, knowledge, calcResult, agentAction, parsedAttachment);
    const conversationId = await logConversationRecord({
      sessionId,
      userId: currentUserId,
      userMessage: logLabel,
      botResponse: fallbackReply,
      sources: ragSources
    });
    return res.status(200).json({
      response: fallbackReply,
      conversationId,
      agentAction,
      calcResult,
      sources: ragSources
    });
  } catch (error) {
    console.error('[ChatBot Error]:', error);
    res.status(500).json({ error: 'Error al comunicarse con la IA.' });
  }
};

export const submitChatFeedback = async (req, res) => {
  try {
    const { conversationId, helpful } = req.body;
    const feedbackVal = helpful ? 'HELPFUL' : 'NOT_HELPFUL';
    if (conversationId && req.chatAccount) {
      await query(
        `UPDATE chatbot_conversations SET feedback = $1 WHERE id = $2 AND user_id = $3 AND private_scope`,
        [feedbackVal, conversationId, req.chatAccount.id]
      ).catch(() => {});
    }
    return res.status(200).json({
      message: 'Valoración recibida.',
      helpful: Boolean(helpful)
    });
  } catch (_error) {
    return res.status(500).json({ error: 'No se pudo registrar el feedback.' });
  }
};

export const requireChatAccount = async (req, res, next) => {
  try {
    const account = await userModel.findById(req.user.userId);
    if (!account?.is_active || account.role !== req.user.role) {
      return res.status(403).json({ error: 'Se requiere una cuenta activa.' });
    }
    req.chatAccount = account;
    next();
  } catch (error) { next(error); }
};

export const getPrivateChatHistory = async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT id, user_message, bot_response FROM chatbot_conversations WHERE user_id = $1 AND private_scope ORDER BY id DESC LIMIT 30;',
      [req.chatAccount.id]
    );
    res.set('Cache-Control', 'private, no-store');
    res.json({ history: rows.reverse() });
  } catch (error) { next(error); }
};
