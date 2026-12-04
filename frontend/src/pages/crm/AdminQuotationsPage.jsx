import { useAuth } from '../../context/AuthContext.jsx';
import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import { FileText, Plus, Download, Search, MessageCircle, QrCode } from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../../services/api.js';

const QUOTATION_STATUS = {
  DRAFT: ['Borrador', 'neutral'], SENT: ['Emitida', 'info'], VIEWED: ['Vista', 'info'],
  PENDING: ['Pendiente', 'warning'], APPROVED: ['Aprobada', 'success'],
  REJECTED: ['Rechazada', 'danger'], EXPIRED: ['Vencida', 'neutral']
};

const CORPORATE_WA = '51956710062';

const AdminQuotationsPage = () => {
  const { primaryRole } = useAuth();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchParams] = useSearchParams();
  const initialVerify = searchParams.get('verify') || '';

  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState(initialVerify);

  const [quoteTitle, setQuoteTitle] = useState('');
  const [quoteAmount, setQuoteAmount] = useState('');
  const [quoteDesc, setQuoteDesc] = useState('');
  const [leadId, setLeadId] = useState('');
  const [leads, setLeads] = useState([]);
  const [isQuoting, setIsQuoting] = useState(false);

  const fetchQuotationsAndLeads = useCallback(async () => {
    try {
      const [qRes, lRes] = await Promise.all([
        api.get('/quotations'),
        api.get('/leads')
      ]);
      setQuotations(qRes.data.quotations || qRes.data || []);
      setLeads(lRes.data.leads || lRes.data || []);
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/quotations'), api.get('/leads')])
      .then(([qRes, lRes]) => {
        if (!active) return;
        setQuotations(qRes.data.quotations || qRes.data || []);
        setLeads(lRes.data.leads || lRes.data || []);
      })
      .catch(err => console.error('Error fetching data:', err))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const handleSendQuote = async () => {
    if (!quoteTitle || !quoteAmount || !leadId) return Swal.fire('Error', 'Ingrese título, monto y seleccione un cliente', 'error');
    setIsQuoting(true);
    const subtotalVal = parseFloat(quoteAmount);
    const taxVal = +(subtotalVal * 0.18).toFixed(2);
    const totalVal = +(subtotalVal + taxVal).toFixed(2);
    const validUntil = new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0];
    try {
      await api.post('/quotations', {
        title: quoteTitle,
        description: quoteDesc,
        lead_id: leadId,
        items: [{ description: quoteTitle, quantity: 1, unit_price: subtotalVal, subtotal: subtotalVal }],
        subtotal: subtotalVal,
        tax: taxVal,
        total: totalVal,
        currency: 'USD',
        status: 'SENT',
        valid_until: validUntil
      });
      Swal.fire('¡Éxito!', 'Cotización emitida (incluye sello QR). El cliente ya puede revisarla en su Portal de Cliente.', 'success');
      setShowForm(false);
      setQuoteTitle('');
      setQuoteAmount('');
      setQuoteDesc('');
      setLeadId('');
      await fetchQuotationsAndLeads();
    } catch {
      Swal.fire('Error', 'No se pudo generar la cotización', 'error');
    } finally {
      setIsQuoting(false);
    }
  };

  const handleDownload = async (q) => {
    Swal.fire({
      title: 'Generando PDF Oficial (con QR)...',
      text: 'Por favor espere un momento.',
      icon: 'info',
      showConfirmButton: false,
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading()
    });

    try {
      const querySuffix = q.dl_token ? `?dl_token=${encodeURIComponent(q.dl_token)}` : '';
      const response = await api.get(`/quotations/${q.id}/pdf${querySuffix}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Cotizacion_${q.quotation_number}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      Swal.close();
    } catch {
      Swal.fire('Error', 'No se pudo generar el documento.', 'error');
    }
  };

  const buildQuotationWhatsAppUrl = (q) => {
    const matchedLead = leads.find(l => String(l.id) === String(q.lead_id));
    const rawPhone = (matchedLead?.contact_phone || CORPORATE_WA).replace(/[^0-9]/g, '');
    const phone = rawPhone.length === 9 ? `51${rawPhone}` : rawPhone || CORPORATE_WA;
    const origin = window.location.origin;
    const dlSuffix = q.dl_token ? `?dl_token=${encodeURIComponent(q.dl_token)}` : '';
    const pdfLink = q.dl_token ? `${origin}/api/quotations/${q.id}/pdf${dlSuffix}` : `${origin}/client/quotations`;
    const msg = encodeURIComponent(
      `Estimado(a) *${q.lead_name || matchedLead?.contact_name || 'Cliente Corporativo'}* (*${q.lead_company || matchedLead?.company_name || 'Operación Minera'}*),\n\nLe compartimos nuestra Cotización Técnico-Comercial Oficial *${q.quotation_number}*:\n• *Proyecto:* ${q.title}\n• *Inversión Total:* ${q.currency || 'USD'} $ ${Number(q.total).toLocaleString('en-US', { minimumFractionDigits: 2 })}\n• *Descarga Directa PDF (con QR):* ${pdfLink}\n\nQuedamos atentos para coordinar la orden de compra o visita técnica.\n*Dewatering Solutions S.A.C. (ISO 9001)*`
    );
    return `https://wa.me/${phone}?text=${msg}`;
  };

  const issueDraft = async quote => {
    try {
      const { data } = await api.get('/users/clients');
      const options = Object.fromEntries(data.clients.map(client => [client.id, `${client.full_name} · ${client.email}`]));
      options.external = 'Prospecto sin cuenta de cliente';
      const selection = await Swal.fire({
        title: 'Emitir cotización', text: 'Verifica el destinatario antes de emitir este borrador.',
        input: 'select', inputOptions: options, inputValue: quote.client_id || '',
        inputPlaceholder: 'Selecciona el destinatario', showCancelButton: true,
        confirmButtonText: 'Emitir', cancelButtonText: 'Cancelar',
        inputValidator: value => value ? undefined : 'Selecciona un destinatario.'
      });
      if (!selection.isConfirmed) return;
      await api.put(`/quotations/${quote.id}`, {
        client_id: selection.value === 'external' ? null : selection.value, status: 'SENT'
      });
      await fetchQuotationsAndLeads();
    } catch (error) {
      Swal.fire('No se pudo emitir', error.response?.data?.error || 'Intenta nuevamente.', 'error');
    }
  };

  const removeQuotation = async quote => {
    const result = await Swal.fire({
      title: '¿Eliminar cotización?', text: quote.quotation_number, icon: 'warning',
      showCancelButton: true, confirmButtonText: 'Eliminar', cancelButtonText: 'Cancelar'
    });
    if (!result.isConfirmed) return;
    try {
      await api.delete(`/quotations/${quote.id}`);
      setQuotations(items => items.filter(item => item.id !== quote.id));
    } catch (error) {
      Swal.fire('No se pudo eliminar', error.response?.data?.error || 'Intenta nuevamente.', 'error');
    }
  };

  const filteredQuotations = quotations.filter(q =>
    (statusFilter === 'ALL' || q.status === statusFilter) && (
    !search.trim() ||
    q.quotation_number?.toLowerCase().includes(search.toLowerCase()) ||
    q.title?.toLowerCase().includes(search.toLowerCase()) ||
    q.lead_name?.toLowerCase().includes(search.toLowerCase()) ||
    q.lead_company?.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <DashboardLayout title="Gestión de Cotizaciones" subtitle="Emite propuestas y compártelas por WhatsApp">
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem', gap: '1rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: '0.5rem', flex: 1, minWidth: '300px' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={18} style={{ position: 'absolute', left: 12, top: 10, color: 'var(--text-secondary)' }} />
            <input
              type="text"
              className="input-control"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar por código COT-2026, cliente o equipo..."
              style={{ paddingLeft: '2.5rem', margin: 0 }}
            />
          </div>
        </div>
        <select className="input-control" style={{ width: 'auto' }} aria-label="Filtrar por estado" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          <option value="ALL">Todos los estados</option>
          {Object.entries(QUOTATION_STATUS).map(([value, [label]]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          <Plus size={18} /> Nueva Cotización
        </button>
      </div>

      {showForm && (
        <div className="animate-fade-in" style={{ marginBottom: '2rem', border: '1px solid var(--border-color)', borderRadius: '12px', backgroundColor: 'var(--bg-secondary)', padding: '2rem', boxShadow: 'var(--shadow-sm)' }}>
          <h3 style={{ marginBottom: '1.5rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '1.2rem' }}>
            <div style={{ width: 36, height: 36, borderRadius: '8px', background: 'var(--accent-light)', color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <FileText size={18}/>
            </div>
            Generar Nueva Cotización Oficial (con Verificación QR)
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
            <div>
              <label style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '0.5rem' }}>Cliente o empresa</label>
              <select className="input-control" value={leadId} onChange={e => setLeadId(e.target.value)}>
                <option value="">-- Seleccionar Cliente --</option>
                {leads.map(l => (
                  <option key={l.id} value={l.id}>{l.contact_name} {l.company_name ? `(${l.company_name})` : ''}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '0.5rem' }}>Título de la Propuesta</label>
              <input type="text" className="input-control" value={quoteTitle} onChange={e => setQuoteTitle(e.target.value)} placeholder="Ej. Suministro de Filtro Prensa FPA-1500" />
            </div>
            <div>
              <label style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '0.5rem' }}>Subtotal Valor Venta (USD)</label>
              <input type="number" className="input-control" value={quoteAmount} onChange={e => setQuoteAmount(e.target.value)} placeholder="Ej. 85000" />
            </div>
          </div>
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '0.5rem' }}>Descripción / Especificaciones Técnicas</label>
            <textarea className="input-control" rows="3" value={quoteDesc} onChange={e => setQuoteDesc(e.target.value)} placeholder="Alcance técnico, garantías ISO 9001 y condiciones de entrega..."></textarea>
          </div>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
            <button className="btn btn-ghost" onClick={() => setShowForm(false)}>Cancelar</button>
            <button className="btn btn-primary" onClick={handleSendQuote} disabled={isQuoting}>
              {isQuoting ? 'Generando PDF y Guardando...' : 'Confirmar y Emitir'}
            </button>
          </div>
        </div>
      )}

      <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
            <tr>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>N° Cotización</th>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Detalle</th>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Monto Total (inc. IGV)</th>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Estado</th>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'right' }}>Acciones (PDF QR / WhatsApp)</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="5" style={{ padding: '2rem', textAlign: 'center' }}>Cargando cotizaciones...</td></tr>
            ) : filteredQuotations.length === 0 ? (
              <tr><td colSpan="5" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No hay cotizaciones registradas.</td></tr>
            ) : filteredQuotations.map(q => (
              <tr key={q.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                <td style={{ padding: '1.25rem 1.5rem' }}>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <QrCode size={15} color="var(--accent-primary)" />
                    {q.quotation_number}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Emisión: {new Date(q.created_at).toLocaleDateString('es-PE')}</div>
                </td>
                <td style={{ padding: '1.25rem 1.5rem' }}>
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{q.title}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Cliente: {q.lead_company || q.lead_name || 'Cliente Corporativo'}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Vence: {q.valid_until ? new Date(q.valid_until).toLocaleDateString('es-PE') : '15 días'}</div>
                </td>
                <td style={{ padding: '1.25rem 1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {q.currency === 'PEN' ? 'S/.' : '$'} {Number(q.total).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </td>
                <td style={{ padding: '1.25rem 1.5rem' }}>
                  <span className={`quotation-status quotation-status--${QUOTATION_STATUS[q.status]?.[1] || 'neutral'}`}>
                    {QUOTATION_STATUS[q.status]?.[0] || 'Sin estado'}
                  </span>
                </td>
                <td style={{ padding: '1.25rem 1.5rem', textAlign: 'right' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    {q.status === 'DRAFT' ? <button className="btn btn-primary" onClick={() => issueDraft(q)}>Emitir borrador</button> : <>
                    <button
                      onClick={() => handleDownload(q)}
                      className="btn-outline"
                      title="Descargar PDF Oficial (con QR)"
                      style={{ padding: '0.45rem 0.75rem', borderRadius: '8px', fontSize: '0.8rem', color: 'var(--accent-primary)' }}
                    >
                      <Download size={16} color="var(--accent-primary)" /> PDF + QR
                    </button>
                    <a
                      href={buildQuotationWhatsAppUrl(q)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Enviar Cotización por WhatsApp Business"
                      style={{
                        padding: '0.45rem 0.75rem',
                        borderRadius: '8px',
                        backgroundColor: '#25D366',
                        color: '#fff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '0.8rem',
                        fontWeight: 600
                      }}
                    >
                      <MessageCircle size={16} /> WhatsApp
                    </a></>}
                    {primaryRole === 'SUPER_ADMIN' && <button className="btn btn-ghost" onClick={() => removeQuotation(q)}>Eliminar</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
};

export default AdminQuotationsPage;
