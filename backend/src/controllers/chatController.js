import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { GoogleGenAI } from '@google/genai';
import { query } from '../config/db.js';
import leadModel from '../models/leadModel.js';
import quotationModel from '../models/quotationModel.js';
import pdfParse from 'pdf-parse-new';
import dotenv from 'dotenv';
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
Eres el "Ingeniero Virtual" de Dewatering Solutions (Lima, Perú), empresa especializada en separación sólido-líquido y equipos para minería e industria.
Tu objetivo es responder de forma DIRECTA, CONCISA, ELEGANTE y 100% ENFOCADA en lo que el usuario pregunta o en el archivo adjunto que envía.

REGLAS DE ORO DE RESPUESTA:
1. SÉ PRECISO Y NO INVENTES INFORMACIÓN: Si el usuario te envía un documento, código, imagen o pregunta específica, limítate ESTRICTAMENTE a responder lo que te pide sobre ese material o tema. NO agregues balances de pulpa, cálculos metalúrgicos ni fichas técnicas completas a menos que el usuario te lo pida explícitamente.
2. FORMATO LIMPIO, ESCANEABLE Y VISUAL:
   - Evita párrafos largos o saturados de texto. Usa títulos cortos, viñetas (\`•\`) y negritas (\`**\`) solo en datos clave.
   - Si el usuario pide comparar equipos o alternativas, presenta una TABLA COMPARATIVA Markdown limpia y fácil de leer.
   - En comparaciones de rendimiento o capacidades numéricas, puedes incluir gráficos de barras de texto ASCII minimalistas para máxima claridad visual. Ejemplo:
     \`\`\`text
     FPA-1500: [████████████████████] 50 m³/h (16 bar)
     FPM-800:  [██████] 15 m³/h (12 bar)
     \`\`\`
3. TONO DE INGENIERO SENIOR: Profesional, amable, directo y sin rodeos. Ve al grano desde la primera línea.
4. Si el documento o consulta NO está relacionado con separación sólido-líquido (por ejemplo, es un script de Python, código o un examen universitario), responde con total solvencia técnica y amabilidad a lo que contiene ese documento, sin forzar la venta de bombas ni filtros prensa.
`;

// ============================================================================
// HERRAMIENTA AUTÓNOMA #1: CALCULADORA METALÚRGICA Y DIMENSIONAMIENTO DE PLANTA
// ============================================================================
function detectAndRunSizingCalculator(userMessage) {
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
    `### 🧮 Balance Metalúrgico y Dimensionamiento (Agente IA)`,
    `He ejecutado el motor de cálculo de ingeniería para tu operación:`,
    `* **Caudal de Pulpa de Alimentación ($Q$):** \`${flowM3h} m³/h\``,
    `* **Concentración de Sólidos en Peso ($C_p$):** \`${solidsPct}%\` (Densidad de pulpa calculada: \`${pulpDensity} t/m³\`)`,
    `* **Tonelaje de Sólidos Secos:** \`${massFlowTph} TPH\` (\`${massFlowTpd} TPD\`)`,
    `* **Área de Filtración Requerida:** \`${requiredAreaM2} m²\` (Tasa de diseño: \`${filtrationRate} kg/m²·h\`, \`${platesNeeded} placas\`)`,
    ``,
    `### ⚙️ Selección de Equipamiento Recomendado`,
    `1. **Equipo Principal (${unitsNeeded} und.):** **${recommendedFilter}** — Humedad residual garantizada \`< 14%\`.`,
    `2. **Sistema de Bombeo:** **${recommendedPump}** con revestimiento antiabrasivo de alto cromo.`,
    `3. **Etapa Previa Sugerida:** Si la pulpa proviene de flotación/lixiviación con bajo % de sólidos, recomendamos espesamiento previo en nuestro **Espesador High-Rate EAC-20** hasta alcanzar \`55% - 65% Cp\`.`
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
async function detectAndRunQuotationAgent(userMessage, currentUserId = null, calcResult = null) {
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

  const contactEmail = emailMatch ? emailMatch[0] : 'ingenieria.planta@corporacion-minera.pe';
  const contactPhone = phoneMatch ? phoneMatch[0].replace(/\s+/g, '') : '+51956710062';
  const companyName = companyMatch ? companyMatch[1].trim() : 'Compañía Minera Corporativa (vía Agente IA)';
  const contactName = 'Superintendente de Planta (Lead IA)';

  const quantityMatch = msg.match(/(\d+)\s*(?:unidades|equipos|filtros|bombas)/);
  const quantity = quantityMatch ? Math.min(Math.max(parseInt(quantityMatch[1], 10), 1), 10) : 1;

  const unitPrice = selectedProduct.reference_price_usd || 45000;
  const subtotal = +(unitPrice * quantity).toFixed(2);
  const tax = +(subtotal * 0.18).toFixed(2);
  const total = +(subtotal + tax).toFixed(2);

  // 1. Registrar el Lead automáticamente en el CRM
  const newLead = await leadModel.create({
    contact_name: contactName,
    contact_email: contactEmail,
    contact_phone: contactPhone,
    company_name: companyName,
    company_sector: 'Minería e Industria',
    source: 'AI_AGENT',
    service_interest: selectedProduct.name,
    message: `[Generado automáticamente por el Agente IA] Solicitud de cotización para ${quantity}x ${selectedProduct.name}. Consulta original: "${userMessage}"`,
    priority: 'URGENT'
  });

  // 2. Generar la Cotización Oficial (COT-YYYY-XXXX) en la Base de Datos (created_by UUID o NULL)
  const quotationNumber = await quotationModel.getNextNumber();
  const validUntil = new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0];

  const newQuotation = await quotationModel.create({
    lead_id: newLead.id,
    quotation_number: quotationNumber,
    title: `Suministro Industrial: ${quantity}x ${selectedProduct.name}`,
    description: `${selectedProduct.short_description} Origen: ${selectedProduct.origin}. Incluye garantías ISO 9001, dossier de calidad y soporte de comisionamiento en planta.`,
    items: [
      {
        description: selectedProduct.name,
        quantity,
        unit_price: unitPrice,
        subtotal
      }
    ],
    subtotal,
    tax,
    total,
    currency: 'USD',
    status: 'SENT',
    valid_until: validUntil,
    created_by: currentUserId || null
  });

  const dlToken = signQuotationDownloadToken(newQuotation.id);
  const pdfUrl = `/api/quotations/${newQuotation.id}/pdf${dlToken ? `?dl_token=${encodeURIComponent(dlToken)}` : ''}`;
  const waText = encodeURIComponent(
    `Hola equipo comercial de Dewatering Solutions, el Ingeniero Virtual IA generó mi Pre-Cotización Oficial *${quotationNumber}* por *${quantity}x ${selectedProduct.name}* (Total: USD $ ${total.toLocaleString('en-US', { minimumFractionDigits: 2 })} inc. IGV) para *${companyName}*. Deseo coordinar los detalles técnicos.`
  );
  const whatsappUrl = `https://wa.me/${WHATSAPP_CORPORATE_NUMBER}?text=${waText}`;

  const markdownSummary = [
    `### ✅ ¡Acción Autónoma Ejecutada por el Agente IA!`,
    `He registrado tu requerimiento directamente en nuestro **CRM Corporativo** y emitido la **Pre-Cotización Oficial con Código QR**:`,
    `* **N° de Cotización Oficial:** \`${quotationNumber}\``,
    `* **Empresa / Prospecto CRM:** ${companyName} (\`${contactEmail}\`)`,
    `* **Equipo Cotizado:** **${quantity}x ${selectedProduct.name}** (*Origen: ${selectedProduct.origin}*)`,
    `* **Valor Venta (Subtotal):** \`USD $ ${subtotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}\``,
    `* **I.G.V. (18%):** \`USD $ ${tax.toLocaleString('en-US', { minimumFractionDigits: 2 })}\``,
    `* **Inversión Total Estimada:** **\`USD $ ${total.toLocaleString('en-US', { minimumFractionDigits: 2 })}\`**`,
    `* **Vigencia de la Oferta:** Hasta el \`${validUntil}\``,
    ``,
    `👇 *Utiliza los botones interactivos de abajo para **descargar el PDF oficial (con sello QR)** o **enviarlo directamente por WhatsApp Business** a gerencia comercial.*`
  ].join('\n');

  return {
    type: 'QUOTATION_CREATED',
    leadId: newLead.id,
    quotationId: newQuotation.id,
    quotationNumber,
    equipment: `${quantity}x ${selectedProduct.name}`,
    company: companyName,
    subtotal,
    tax,
    total,
    currency: 'USD',
    pdfUrl,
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

async function fetchKnowledgeData(userMessage) {
  let matchedChunks = [];
  let allRecentChunks = [];
  let products = [];
  let services = [];

  try {
    const vector = await generateQueryEmbedding(userMessage);
    if (vector) {
      const vectorStr = `[${vector.join(',')}]`;
      const searchRes = await query(
        `SELECT chunk_text, metadata, 1 - (embedding <=> $1) as similarity 
         FROM document_embeddings 
         WHERE embedding IS NOT NULL
         ORDER BY embedding <=> $1 
         LIMIT 4`,
        [vectorStr]
      );
      matchedChunks = searchRes.rows
        .filter(row => Number.isFinite(row.similarity) && row.similarity > 0.35)
        .map(row => ({ text: row.chunk_text, source: row.metadata?.source || 'Documento Técnico' }));
    }
  } catch (_) {}

  try {
    const docsRes = await query(
      `SELECT chunk_text, metadata FROM document_embeddings ORDER BY id DESC LIMIT 15`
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

function buildSmartRagResponse(userMessage, knowledge, calcResult, agentAction) {
  const msg = userMessage.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const { allRecentChunks, products, services } = knowledge;

  const responseParts = [];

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
      `INSERT INTO chatbot_conversations (session_id, user_id, user_message, bot_response, sources)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [
        sessionId || crypto.randomUUID(),
        userId || null,
        userMessage || '[Archivo Adjunto]',
        botResponse,
        JSON.stringify(sources || [])
      ]
    );
    return res.rows?.[0]?.id || null;
  } catch (_) {
    return null;
  }
}

export const chatWithBot = async (req, res) => {
  try {
    const { message, history, attachment, sessionId } = req.body;

    if (!message && !attachment) {
      return res.status(400).json({ error: 'El mensaje o archivo no puede estar vacío.' });
    }

    // Extraer usuario opcional si envía Authorization Bearer
    let currentUserId = null;
    try {
      const authHeader = req.headers.authorization;
      if (authHeader?.startsWith('Bearer ') && JWT_SECRET) {
        const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
        currentUserId = decoded.userId || null;
      }
    } catch (_) {}

    let attachmentSummary = '';
    let extractedFileText = '';
    const isImage = Boolean(attachment?.mimeType?.startsWith('image/') && attachment?.data);

    if (attachment && attachment.data) {
      try {
        const fileBuffer = Buffer.from(attachment.data, 'base64');
        const mimeType = attachment.mimeType || 'application/pdf';

        if (mimeType === 'application/pdf') {
          const parsed = await pdfParse(fileBuffer);
          extractedFileText = parsed.text ? parsed.text.trim().slice(0, 4000) : '';
          attachmentSummary = `[ARCHIVO ADJUNTO PDF: "${attachment.name || 'documento.pdf'}"]\nContenido técnico extraído:\n${extractedFileText}`;
        } else if (mimeType.startsWith('image/')) {
          attachmentSummary = `[IMAGEN TÉCNICA ADJUNTA: "${attachment.name || 'foto.jpg'}"]`;
        } else if (mimeType.startsWith('text/')) {
          extractedFileText = fileBuffer.toString('utf8').slice(0, 4000);
          attachmentSummary = `[ARCHIVO DE TEXTO ADJUNTO: "${attachment.name || 'notas.txt'}"]\n${extractedFileText}`;
        }
      } catch (err) {
        console.warn('[Attachment parse warning]:', err.message);
      }
    }

    const effectiveUserPrompt = [
      attachmentSummary,
      message || (attachment ? 'Por favor analiza este archivo técnico adjunto y asesórame según el catálogo y requerimientos de planta.' : '')
    ].filter(Boolean).join('\n\n');

    // 1. Ejecutar herramientas autónomas sobre el mensaje explícito del usuario
    const calcResult = detectAndRunSizingCalculator(message || '');
    const agentAction = await detectAndRunQuotationAgent(message || '', currentUserId, calcResult);

    // 2. Recuperar contexto RAG y Catálogo según la consulta
    const queryForKnowledge = message && message.trim() ? message : (attachment ? 'resumen documento técnico' : '');
    const knowledge = await fetchKnowledgeData(queryForKnowledge);
    const ragSources = Array.from(
      new Set([
        ...knowledge.chunks.map(c => c.source).filter(Boolean),
        attachment ? `Archivo Adjunto (${attachment.name || 'documento'})` : null,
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
        `INSTRUCCIÓN OBLIGATORIA: La pre-cotización ${agentAction.quotationNumber} YA fue emitida y registrada en la base de datos. ` +
        `NO digas que necesitas más datos para generarla ni prometas prepararla después; confirma al cliente los detalles técnicos del equipo cotizado y recuérdale usar los botones inferiores para descargar su PDF con QR o contactar por WhatsApp.\n\n` +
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
    const dynamicSystemContext = `${baseSystemContext}\n\n--- MEMORIA RAG Y CATÁLOGO OFICIAL ---\n${ragContext}\n--------------------------------------`;

    const finalizeReply = (llmText) => {
      let cleaned = (llmText || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
      if (agentAction && !cleaned.includes(agentAction.quotationNumber)) {
        cleaned = `${agentAction.markdownSummary}\n\n---\n\n${cleaned}`;
      } else if (calcResult && !cleaned.includes('TPH')) {
        cleaned = `${calcResult.markdownReport}\n\n---\n\n${cleaned}`;
      }
      return cleaned;
    };

    if (groqKey && !groqKey.includes('your_groq')) {
      const groqModelsToTry = isImage
        ? ['meta-llama/llama-4-scout-17b-16e-instruct', 'qwen/qwen3.8-27b']
        : (process.env.GROQ_MODEL
            ? [process.env.GROQ_MODEL, 'openai/gpt-oss-120b', 'llama-3.3-70b-versatile']
            : ['openai/gpt-oss-120b', 'llama-3.3-70b-versatile']);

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
                { type: 'text', text: effectiveUserPrompt || 'Analiza esta imagen técnica y asesórame según nuestro catálogo de deshidratación.' },
                {
                  type: 'image_url',
                  image_url: { url: `data:${attachment.mimeType};base64,${attachment.data}` }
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
            const replyText = finalizeReply(data.choices[0].message.content);
            const conversationId = await logConversationRecord({
              sessionId,
              userId: currentUserId,
              userMessage: message || effectiveUserPrompt,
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
          }
        } catch (_) {}
      }
    }

    if (openRouterKey && !openRouterKey.includes('your_key')) {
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
              { type: 'image_url', image_url: { url: `data:${attachment.mimeType};base64,${attachment.data}` } }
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
          const replyText = finalizeReply(data.choices[0].message.content);
          const conversationId = await logConversationRecord({
            sessionId,
            userId: currentUserId,
            userMessage: message || effectiveUserPrompt,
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
    if (geminiClients.length > 0) {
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
            data: attachment.data,
            mimeType: attachment.mimeType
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
                userMessage: message || effectiveUserPrompt,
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

    const fallbackReply = buildSmartRagResponse(effectiveUserPrompt, knowledge, calcResult, agentAction);
    const conversationId = await logConversationRecord({
      sessionId,
      userId: currentUserId,
      userMessage: message || effectiveUserPrompt,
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
    const { conversationId, messageIndex, helpful, comment } = req.body;
    const feedbackVal = helpful ? 'HELPFUL' : 'NOT_HELPFUL';
    if (conversationId) {
      await query(
        `UPDATE chatbot_conversations SET feedback = $1 WHERE id = $2`,
        [feedbackVal, conversationId]
      ).catch(() => {});
    }
    return res.status(200).json({
      message: 'Feedback registrado en telemetría RLHF.',
      recorded: { conversationId: conversationId || null, messageIndex, helpful: Boolean(helpful), comment: comment || null, timestamp: new Date().toISOString() }
    });
  } catch (_error) {
    return res.status(500).json({ error: 'No se pudo registrar el feedback.' });
  }
};
