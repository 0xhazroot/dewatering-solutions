import jwt from 'jsonwebtoken';
import quotationModel from '../models/quotationModel.js';
import leadModel from '../models/leadModel.js';
import userModel from '../models/userModel.js';
import auditService from '../services/auditService.js';
import { signQuotationDownloadToken } from './chatController.js';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';

const VALID_STATUSES = ['DRAFT', 'SENT', 'VIEWED', 'APPROVED', 'REJECTED', 'EXPIRED'];
const CLIENT_ALLOWED_STATUSES = ['APPROVED', 'REJECTED'];

function clientOwnsQuotation(quotation, userId) {
  return Boolean(userId && quotation.client_id && quotation.status !== 'DRAFT' &&
    String(quotation.client_id) === String(userId));
}

function attachDownloadToken(q, mayShare) {
  if (!q) return q;
  const { request_key, ...quotation } = q;
  return { ...quotation, dl_token: mayShare && !q.client_id && q.status !== 'DRAFT'
    ? signQuotationDownloadToken(q.id) : null };
}

async function validateClient(id) {
  if (!id) return null;
  const user = await userModel.findById(id);
  if (user?.role !== 'CLIENT' || !user.is_active) {
    throw Object.assign(new Error('Seleccione un cliente activo.'), { statusCode: 400 });
  }
  return user.id;
}

export const create = async (req, res, next) => {
  try {
    const lead = req.body.lead_id ? await leadModel.findById(req.body.lead_id) : null;
    const matchedClient = lead?.contact_email ? await userModel.findByEmail(lead.contact_email.trim().toLowerCase()) : null;
    const client_id = req.body.client_id !== undefined
      ? await validateClient(req.body.client_id)
      : matchedClient?.role === 'CLIENT' && matchedClient.is_active ? matchedClient.id : null;
    const defaultValidUntil = new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0];
    const data = {
      ...req.body,
      status: req.body.status || 'SENT',
      valid_until: req.body.valid_until || defaultValidUntil,
      client_id,
      request_key: null,
      created_by: req.user.userId
    };
    const quotation = await quotationModel.create(data);
    await auditService.log(req, 'CREATE', 'QUOTATION', quotation.id, null, quotation);
    res.status(201).json({ message: 'Cotización creada.', quotation: attachDownloadToken(quotation, req.user.role !== 'CLIENT') });
  } catch (error) { next(error); }
};

export const getAll = async (req, res, next) => {
  try {
    const filters = { ...req.query };
    if (req.user?.role === 'CLIENT' && req.clientScope) {
      filters.client_id = req.user.userId;
    }
    const rows = await quotationModel.findAll(filters);
    const quotations = rows.map(row => attachDownloadToken(row, req.user.role !== 'CLIENT'));
    res.json({ quotations });
  } catch (error) { next(error); }
};

export const getById = async (req, res, next) => {
  try {
    const quotation = await quotationModel.findById(req.params.id);
    if (!quotation) return res.status(404).json({ error: 'Cotización no encontrada.' });
    if (req.user?.role === 'CLIENT' && !clientOwnsQuotation(quotation, req.user.userId)) {
      return res.status(403).json({ error: 'No tiene permisos para acceder a esta cotización.' });
    }
    res.json({ quotation: attachDownloadToken(quotation, req.user.role !== 'CLIENT') });
  } catch (error) { next(error); }
};

export const update = async (req, res, next) => {
  try {
    const old = await quotationModel.findById(req.params.id);
    if (!old) return res.status(404).json({ error: 'Cotización no encontrada.' });
    const changes = { ...req.body };
    if (changes.client_id !== undefined) changes.client_id = await validateClient(changes.client_id);
    const quotation = await quotationModel.update(req.params.id, changes);
    await auditService.log(req, 'UPDATE', 'QUOTATION', quotation.id, old, quotation);
    res.json({ message: 'Cotización actualizada.', quotation: attachDownloadToken(quotation, req.user.role !== 'CLIENT') });
  } catch (error) { next(error); }
};

export const remove = async (req, res, next) => {
  try {
    const quotation = await quotationModel.delete(req.params.id);
    if (!quotation) return res.status(404).json({ error: 'Cotización no encontrada.' });
    await auditService.log(req, 'DELETE', 'QUOTATION', quotation.id, quotation, null);
    res.json({ message: 'Cotización eliminada.' });
  } catch (error) { next(error); }
};

export const getStats = async (req, res, next) => {
  try {
    const stats = await quotationModel.getStats();
    res.json({ stats });
  } catch (error) { next(error); }
};

export const updateStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: `Estado inválido. Valores permitidos: ${VALID_STATUSES.join(', ')}.` });
    }

    const old = await quotationModel.findById(req.params.id);
    if (!old) return res.status(404).json({ error: 'Cotización no encontrada.' });

    if (req.user?.role === 'CLIENT') {
      if (!CLIENT_ALLOWED_STATUSES.includes(status)) {
        return res.status(403).json({ error: 'El cliente solo puede aprobar o rechazar la cotización.' });
      }
      if (!['SENT', 'VIEWED', 'PENDING'].includes(old.status) || !clientOwnsQuotation(old, req.user.userId)) {
        return res.status(403).json({ error: 'No puede modificar cotizaciones de otra empresa.' });
      }
    }

    const updatePayload = { status };
    if (status === 'APPROVED') {
      updatePayload.approved_by = req.user.userId;
    }

    const quotation = await quotationModel.update(req.params.id, updatePayload);
    await auditService.log(req, 'UPDATE_STATUS', 'QUOTATION', quotation.id, old, quotation);
    res.json({ message: 'Estado actualizado.', quotation: attachDownloadToken(quotation, req.user.role !== 'CLIENT') });
  } catch (error) { next(error); }
};

export const downloadPDF = async (req, res, next) => {
  try {
    const quotation = await quotationModel.findById(req.params.id);
    if (!quotation) return res.status(404).json({ error: 'Cotización no encontrada.' });

    // Verificar autorización: token firmado de descarga (Chatbot/WhatsApp) O JWT Bearer válido
    const secret = process.env.JWT_SECRET;
    const dlToken = req.query.dl_token;
    const authHeader = req.headers.authorization;
    let authorized = false;
    let authenticated = false;

    if (dlToken && secret && !quotation.client_id && quotation.status !== 'DRAFT') {
      try {
        const decodedDl = jwt.verify(String(dlToken), secret);
        if (decodedDl.purpose === 'QUOTATION_PDF' && String(decodedDl.quotationId) === String(quotation.id)) {
          authorized = true;
        }
      } catch (_) { }
    }

    if (!authorized && authHeader?.startsWith('Bearer ') && secret) {
      try {
        const decodedUser = jwt.verify(authHeader.split(' ')[1], secret);
        if (['SUPER_ADMIN', 'OPERATOR', 'CLIENT'].includes(decodedUser.role)) {
          const account = await userModel.findById(decodedUser.userId);
          authenticated = Boolean(account?.is_active && account.role === decodedUser.role);
          authorized = authenticated && (decodedUser.role !== 'CLIENT' || clientOwnsQuotation(quotation, account.id));
        }
      } catch (_) { }
    }

    if (!authorized) {
      return res.status(authenticated ? 403 : 401).json({ error: 'Se requiere autorización válida para descargar esta cotización oficial.' });
    }

    res.set('Cache-Control', 'private, no-store');
    const currencySymbol = quotation.currency === 'PEN' ? 'S/.' : 'USD $';
    const totalNum = Number(quotation.total || 0);
    const subtotalNum = Number(quotation.subtotal || (totalNum / 1.18));
    const taxNum = Number(quotation.tax || (totalNum - subtotalNum));

    const publicBaseUrl = process.env.PUBLIC_APP_URL || `${req.protocol}://${req.get('host')}`;
    const verifyUrl = `${publicBaseUrl}/admin/quotations?verify=${encodeURIComponent(quotation.quotation_number)}`;

    let qrBuffer = null;
    try {
      const qrPayload = JSON.stringify({
        empresa: 'Dewatering Solutions SAC',
        cotizacion: quotation.quotation_number,
        cliente: quotation.lead_company || quotation.lead_name || 'Corporativo',
        total: `${quotation.currency || 'USD'} ${totalNum.toFixed(2)}`,
        estado: quotation.status,
        verificacion: verifyUrl
      });
      qrBuffer = await QRCode.toBuffer(qrPayload, { width: 100, margin: 1 });
    } catch (_) { }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Cotizacion_${quotation.quotation_number}.pdf"`);

    const doc = new PDFDocument({ margin: 50 });
    doc.pipe(res);

    // Header Corporativo
    doc.fontSize(20).fillColor('#1d4ed8').text('DEWATERING SOLUTIONS S.A.C.', { align: 'right' });
    doc.fontSize(9).fillColor('#64748b').text('Certificación Internacional ISO 9001:2015 | Separación Sólido-Líquido', { align: 'right' });
    doc.text('Av. Javier Prado Este 492, San Isidro, Lima - Perú', { align: 'right' });
    doc.text('proyectos@dewateringsolutions.com.pe | WhatsApp: +51 956 710 062', { align: 'right' });

    doc.moveDown(1.3);

    // Título y Metadatos
    doc.fontSize(17).fillColor('#0f172a').text('COTIZACIÓN TÉCNICO-COMERCIAL OFICIAL', { align: 'left' });
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor('#1e293b');
    doc.text(`N° de Documento: ${quotation.quotation_number}`);
    doc.text(`Cliente / Empresa: ${quotation.lead_company || quotation.lead_name || 'Cliente Corporativo Minero'}`);
    doc.text(`Fecha de Emisión: ${new Date(quotation.created_at).toLocaleDateString('es-PE')}`);
    doc.text(`Válida hasta: ${quotation.valid_until ? new Date(quotation.valid_until).toLocaleDateString('es-PE') : '15 días calendario'}`);
    doc.text(`Estado: ${quotation.status}`);

    doc.moveDown(1.2);

    // 1. Propuesta Técnica
    doc.fontSize(12.5).fillColor('#1d4ed8').text('1. Alcance y Especificación Técnica', { underline: true });
    doc.moveDown(0.4);
    doc.fontSize(11).fillColor('#0f172a').text(`Proyecto / Suministro: ${quotation.title}`);
    doc.moveDown(0.3);
    doc.fontSize(9.5).fillColor('#334155').text(
      quotation.description || 'Suministro de equipamiento e ingeniería especializada para separación sólido-líquido con garantía post-venta certificada ISO 9001.'
    );

    doc.moveDown(1.2);

    // 2. Resumen Económico e Ítems
    doc.fontSize(12.5).fillColor('#1d4ed8').text('2. Desglose Económico', { underline: true });
    doc.moveDown(0.5);

    const tableTop = doc.y;
    doc.rect(50, tableTop, 500, 22).fill('#e2e8f0');
    doc.fillColor('#0f172a').fontSize(9.5).text('Ítem / Descripción Técnica', 58, tableTop + 6, { width: 270 });
    doc.text('Cant.', 335, tableTop + 6, { width: 45, align: 'center' });
    doc.text('Importe', 420, tableTop + 6, { width: 120, align: 'right' });

    const parsedItems = Array.isArray(quotation.items)
      ? quotation.items
      : (typeof quotation.items === 'string' ? JSON.parse(quotation.items || '[]') : []);
    const itemsList = parsedItems.length > 0
      ? parsedItems
      : [{ description: quotation.title, quantity: 1, unit_price: subtotalNum, subtotal: subtotalNum }];

    let rowY = tableTop + 28;
    itemsList.forEach((item) => {
      const qty = Number(item.quantity || 1);
      const lineSub = Number(item.subtotal || (Number(item.unit_price || subtotalNum) * qty));
      const descText = item.description || quotation.title;
      const textHeight = doc.heightOfString(descText, { width: 270, fontSize: 9.5 });
      doc.fillColor('#1e293b').fontSize(9.5).text(descText, 58, rowY, { width: 270 });
      doc.text(String(qty), 335, rowY, { width: 45, align: 'center' });
      doc.text(`${currencySymbol} ${lineSub.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, 400, rowY, { width: 140, align: 'right' });
      rowY += Math.max(22, textHeight + 8);
    });

    doc.moveTo(50, rowY + 2).lineTo(550, rowY + 2).strokeColor('#cbd5e1').stroke();
    rowY += 10;
    doc.fontSize(10).fillColor('#475569').text('Subtotal (Valor Venta):', 290, rowY, { width: 120, align: 'right' });
    doc.text(`${currencySymbol} ${subtotalNum.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, 415, rowY, { width: 125, align: 'right' });

    rowY += 18;
    doc.text('I.G.V. (18%):', 290, rowY, { width: 120, align: 'right' });
    doc.text(`${currencySymbol} ${taxNum.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, 415, rowY, { width: 125, align: 'right' });

    rowY += 20;
    doc.fontSize(11).fillColor('#059669').text('TOTAL INVERSIÓN:', 270, rowY, { width: 140, align: 'right' });
    doc.text(`${currencySymbol} ${totalNum.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, 415, rowY, { width: 125, align: 'right' });

    const qrY = Math.min(rowY + 40, 680);
    if (qrBuffer) {
      doc.image(qrBuffer, 50, qrY, { width: 82 });
      doc.fontSize(8.5).fillColor('#475569').text('Sello de Verificación Digital QR', 142, qrY + 10);
      doc.text(`Código Único: ${quotation.quotation_number}`, 142, qrY + 23);
      doc.text('Escanee el código QR para validar autenticidad,', 142, qrY + 36);
      doc.text('vigencia y trazabilidad en el Portal Dewatering.', 142, qrY + 48);
    }

    doc.fontSize(9.5).fillColor('#64748b').text('_________________________________', 350, qrY + 35, { width: 190, align: 'center' });
    doc.text('Gerencia de Ingeniería y Proyectos', 350, qrY + 50, { width: 190, align: 'center' });
    doc.text('Dewatering Solutions S.A.C.', 350, qrY + 63, { width: 190, align: 'center' });

    doc.end();
  } catch (error) { next(error); }
};
