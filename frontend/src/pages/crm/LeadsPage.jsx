import { useAuth } from '../../context/AuthContext.jsx';
import FormDialog from '../../components/FormDialog.jsx';
import { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import api from '../../services/api.js';
import Swal from 'sweetalert2';
import { Mail, Phone, Building, Briefcase, Clock, Search, Filter, FileText, MessageCircle } from 'lucide-react';

const SOURCE_LABELS = {
  AI_AGENT: 'Chat Web',
  CHAT_WEB: 'Chat Web',
  WEB: 'Formulario Web',
  TRAINING_WEB: 'Capacitaciones Web',
  REFERRAL: 'Referido Comercial',
  EVENT: 'Evento Minero',
  WHATSAPP: 'WhatsApp',
  RECOVERY: 'Soporte de Acceso'
};

const formatSourceLabel = (source) => SOURCE_LABELS[source] || 'Formulario Web';

const cleanDisplayText = (value) =>
  String(value || '')
    .replace(/\s*\(vía Agente IA\)/gi, '')
    .replace(/\s*\(Lead IA\)/gi, '')
    .replace(/^\[Generado automáticamente por el Agente IA\]\s*/i, '')
    .trim();

const COLUMNS = [
  { id: 'NEW', label: 'Nuevo', color: '#3b82f6', bg: 'rgba(59,130,246,0.1)' },
  { id: 'CONTACTED', label: 'Contactado', color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
  { id: 'EVALUATING', label: 'Evaluando', color: '#8b5cf6', bg: 'rgba(139,92,246,0.1)' },
  { id: 'PROPOSAL', label: 'Propuesta', color: '#06b6d4', bg: 'rgba(6,182,212,0.1)' },
  { id: 'NEGOTIATION', label: 'Negociación', color: '#ec4899', bg: 'rgba(236,72,153,0.1)' },
  { id: 'WON', label: 'Ganado', color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
  { id: 'LOST', label: 'Perdido', color: '#64748b', bg: 'rgba(100,116,139,0.1)' },
];

const CORPORATE_WA = '51956710062';

const buildLeadWhatsAppUrl = (lead) => {
  const rawPhone = (lead?.contact_phone || CORPORATE_WA).replace(/[^0-9]/g, '');
  const phone = rawPhone.length === 9 ? `51${rawPhone}` : rawPhone || CORPORATE_WA;
  const msg = encodeURIComponent(
    `Hola *${lead?.contact_name || 'Estimado(a)'}* (${lead?.company_name || 'Corporación'}), le saluda el equipo de Ingeniería de *Dewatering Solutions (ISO 9001)* respecto a su requerimiento de *${lead?.service_interest || 'Separación Sólido-Líquido'}*. ¿Podemos coordinar los detalles técnicos por este medio?`
  );
  return `https://wa.me/${phone}?text=${msg}`;
};

const LeadsPage = () => {
  const { primaryRole } = useAuth();
  const [showCreate, setShowCreate] = useState(false);
  const [savingLead, setSavingLead] = useState(false);
  const [leadError, setLeadError] = useState('');
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [selectedLead, setSelectedLead] = useState(null);
  const [showQuoteForm, setShowQuoteForm] = useState(false);
  const [quoteTitle, setQuoteTitle] = useState('');
  const [quoteAmount, setQuoteAmount] = useState('');
  const [quoteDesc, setQuoteDesc] = useState('');
  const [isQuoting, setIsQuoting] = useState(false);

  const fetchLeads = useCallback(async () => {
    try {
      const res = await api.get('/leads');
      setLeads(res.data?.leads || res.data || []);
    } catch (err) {
      console.error('Error fetching leads:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.get('/leads')
      .then(res => { if (active) setLeads(res.data?.leads || res.data || []); })
      .catch(err => console.error('Error fetching leads:', err))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const handleDragStart = (e, leadId) => {
    e.dataTransfer.setData('leadId', leadId);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = async (e, targetStatus) => {
    e.preventDefault();
    const leadIdStr = e.dataTransfer.getData('leadId');
    if (!leadIdStr) return;

    const leadToMove = leads.find(l => l.id.toString() === leadIdStr);
    if (leadToMove && leadToMove.status !== targetStatus) {
      setLeads(prev => prev.map(l => l.id.toString() === leadIdStr ? { ...l, status: targetStatus } : l));
      try {
        await api.put(`/leads/${leadIdStr}`, { status: targetStatus });
      } catch (err) {
        console.error('Error updating lead status:', err);
        fetchLeads();
      }
    }
  };

  const filteredLeads = leads.filter(l => {
    const matchesText =
      l.contact_name?.toLowerCase().includes(search.toLowerCase()) ||
      l.company_name?.toLowerCase().includes(search.toLowerCase()) ||
      l.service_interest?.toLowerCase().includes(search.toLowerCase());
    const matchesSource =
      sourceFilter === 'ALL' ||
      (sourceFilter === 'CHAT_WEB' && (l.source === 'AI_AGENT' || l.source === 'CHAT_WEB')) ||
      (sourceFilter === 'WEB' && (l.source === 'WEB' || l.source === 'TRAINING_WEB')) ||
      (sourceFilter === 'URGENT' && (l.priority === 'URGENT' || l.priority === 'HIGH'));
    return matchesText && matchesSource;
  });

  const createLead = async event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setSavingLead(true);
    setLeadError('');
    try {
      const { data } = await api.post('/leads', values);
      setLeads(items => [data.lead, ...items]);
      setSourceFilter('ALL');
      setSearch('');
      setShowCreate(false);
    } catch (error) {
      setLeadError(error.response?.data?.error || 'No se pudo registrar el prospecto.');
    } finally {
      setSavingLead(false);
    }
  };

  const deleteLead = async lead => {
    const result = await Swal.fire({
      title: '¿Eliminar prospecto?', text: lead.company_name || lead.contact_name,
      icon: 'warning', showCancelButton: true, confirmButtonText: 'Eliminar', cancelButtonText: 'Cancelar'
    });
    if (!result.isConfirmed) return;
    try {
      await api.delete(`/leads/${lead.id}`);
      setLeads(items => items.filter(item => item.id !== lead.id));
      setSelectedLead(null);
      setShowQuoteForm(false);
    } catch (error) {
      Swal.fire('No se pudo eliminar', error.response?.data?.error || 'Intenta nuevamente.', 'error');
    }
  };

  const handleSendQuote = async () => {
    if (!quoteTitle || !quoteAmount) return Swal.fire('Error', 'Ingrese título y monto', 'error');
    setIsQuoting(true);
    const amountVal = parseFloat(quoteAmount);
    const taxVal = +(amountVal * 0.18).toFixed(2);
    const totalVal = +(amountVal + taxVal).toFixed(2);
    const validUntil = new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0];
    try {
      await api.post('/quotations', {
        title: quoteTitle,
        description: quoteDesc || `Cotización solicitada por ${selectedLead.company_name}`,
        lead_id: selectedLead.id,
        items: [{ description: quoteTitle, quantity: 1, unit_price: amountVal, subtotal: amountVal }],
        subtotal: amountVal,
        tax: taxVal,
        total: totalVal,
        currency: 'USD',
        status: 'SENT',
        valid_until: validUntil
      });
      await api.put(`/leads/${selectedLead.id}`, { status: 'PROPOSAL' }).catch(() => {});
      await fetchLeads();
      Swal.fire('¡Éxito!', 'Cotización oficial generada (con código QR) y enviada al portal del cliente.', 'success');
      setShowQuoteForm(false);
      setQuoteTitle('');
      setQuoteAmount('');
      setQuoteDesc('');
    } catch {
      Swal.fire('Error', 'No se pudo generar la cotización', 'error');
    } finally {
      setIsQuoting(false);
    }
  };

  return (
    <DashboardLayout title="Tablero de Prospectos" subtitle="Gestión comercial de prospectos y seguimiento de oportunidades">
      <div className="section-toolbar">
        <button className="btn btn-primary" onClick={() => { setLeadError(''); setShowCreate(true); }}>+ Nuevo Prospecto</button>
      </div>
      {showCreate && <FormDialog title="Nuevo Prospecto" onClose={() => setShowCreate(false)} busy={savingLead}>
        <form className="operations-form" onSubmit={createLead}>
          <label>Empresa<input className="input-control" name="company_name" maxLength={200} required /></label>
          <label>Contacto<input className="input-control" name="contact_name" maxLength={150} required /></label>
          <label>Correo<input className="input-control" name="contact_email" type="email" maxLength={200} required /></label>
          <label>Teléfono<input className="input-control" name="contact_phone" type="tel" maxLength={30} /></label>
          <label>Equipo o servicio de interés<input className="input-control" name="service_interest" maxLength={200} /></label>
          <label>Origen<select className="input-control" name="source">
            <option value="REFERRAL">Referencia</option><option value="EVENT">Evento</option><option value="WEB">Formulario web</option>
          </select></label>
          <label>Prioridad<select className="input-control" name="priority" defaultValue="MEDIUM">
            <option value="LOW">Baja</option><option value="MEDIUM">Media</option><option value="HIGH">Alta</option><option value="URGENT">Urgente</option>
          </select></label>
          <label>Mensaje<textarea className="input-control" name="message" rows={3} /></label>
          {leadError && <p role="alert">{leadError}</p>}
          <button className="btn btn-primary" disabled={savingLead}>{savingLead ? 'Guardando…' : 'Guardar prospecto'}</button>
        </form>
      </FormDialog>}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem', gap: '1rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: '0.75rem', flex: 1, minWidth: '300px', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 240 }}>
            <Search size={18} style={{ position: 'absolute', left: 12, top: 10, color: 'var(--text-secondary)' }} />
            <input
              type="text"
              className="input-control"
              placeholder="Buscar por empresa, contacto o equipo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: '2.5rem', margin: 0 }}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Filter size={16} color="var(--text-secondary)" />
            <select
              className="input-control"
              value={sourceFilter}
              onChange={e => setSourceFilter(e.target.value)}
              style={{ width: 'auto', minWidth: 185 }}
            >
              <option value="ALL">Todos los prospectos</option>
              <option value="WEB">Formulario Web</option>
              <option value="CHAT_WEB">Chat Web</option>
              <option value="URGENT">Prioridad Alta / Urgente</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>Cargando pipeline...</div>
      ) : (
        <div style={{
          display: 'flex', gap: '1.25rem', overflowX: 'auto', paddingBottom: '1rem',
          minHeight: 'calc(100vh - 250px)'
        }}>
          {COLUMNS.map(column => {
            const columnLeads = filteredLeads.filter(l => (l.status === 'QUOTED' ? 'PROPOSAL' : l.status) === column.id);
            return (
              <div
                key={column.id}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, column.id)}
                style={{
                  flex: '0 0 300px',
                  backgroundColor: 'var(--bg-secondary)',
                  borderRadius: 'var(--radius-lg)',
                  border: '1px solid var(--border-color)',
                  display: 'flex', flexDirection: 'column',
                  maxHeight: 'calc(100vh - 250px)'
                }}
              >
                <div style={{
                  padding: '1.1rem 1.25rem', borderBottom: '1px solid var(--border-color)',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: column.color }}></div>
                    <h3 style={{ fontSize: '0.95rem', fontWeight: 700 }}>{column.label}</h3>
                  </div>
                  <span style={{
                    backgroundColor: 'var(--bg-primary)', padding: '0.2rem 0.6rem',
                    borderRadius: '100px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)'
                  }}>
                    {columnLeads.length}
                  </span>
                </div>

                <div style={{ padding: '1rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {columnLeads.map(lead => (
                    <div
                      key={lead.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, lead.id)}
                      onClick={() => setSelectedLead(lead)}
                      style={{
                        backgroundColor: 'var(--bg-primary)',
                        padding: '1.15rem', borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-color)',
                        cursor: 'grab', transition: 'transform 0.2s, box-shadow 0.2s',
                      }}
                      onMouseOver={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = 'var(--shadow-md)'; }}
                      onMouseOut={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none'; }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.73rem', fontWeight: 600, color: column.color, backgroundColor: column.bg, padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                          {lead.service_interest || 'General'}
                        </span>
                        <span style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-secondary)', backgroundColor: 'var(--bg-secondary)', padding: '0.18rem 0.5rem', borderRadius: '99px' }}>
                          {formatSourceLabel(lead.source)}
                        </span>
                      </div>
                      <h4 style={{ fontSize: '0.98rem', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>{cleanDisplayText(lead.company_name) || 'Empresa Sin Nombre'}</h4>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)', fontSize: '0.84rem', marginBottom: '0.75rem' }}>
                        <Briefcase size={14} /> {cleanDisplayText(lead.contact_name)}
                      </div>

                      <div style={{ borderTop: '1px dashed var(--border-color)', margin: '0.75rem 0 0 0', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Clock size={12} /> {new Date(lead.created_at).toLocaleDateString('es-PE')}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <a
                            href={buildLeadWhatsAppUrl(lead)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={e => e.stopPropagation()}
                            title="Contactar por WhatsApp Business"
                            style={{
                              backgroundColor: '#25D366',
                              color: '#fff',
                              borderRadius: '6px',
                              padding: '3px 7px',
                              fontSize: '0.7rem',
                              fontWeight: 600,
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px'
                            }}
                          >
                            <MessageCircle size={12} /> WA
                          </a>
                          {(lead.priority === 'URGENT' || lead.priority === 'HIGH') && (
                            <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--danger)' }} title="Prioridad Alta"></span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  {columnLeads.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--text-secondary)', fontSize: '0.85rem', border: '2px dashed var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                      Arrastra un lead aquí
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedLead && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(4px)', padding: '1rem'
        }}>
          <div className="card animate-fade-in" style={{ width: '100%', maxWidth: '620px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '1.25rem' }}>Detalles del Prospecto</h3>
              <button onClick={() => { setSelectedLead(null); setShowQuoteForm(false); }} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--text-secondary)' }}>&times;</button>
            </div>
            <div className="card-body">
              <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: '200px' }}>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>Empresa</p>
                  <p style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}><Building size={16}/> {cleanDisplayText(selectedLead.company_name) || 'No especificado'}</p>
                </div>
                <div style={{ flex: 1, minWidth: '200px' }}>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>Contacto</p>
                  <p style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}><Briefcase size={16}/> {cleanDisplayText(selectedLead.contact_name)}</p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap', backgroundColor: 'var(--bg-primary)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>Email</p>
                  <p style={{ fontWeight: 500, display: 'flex', alignItems: 'center', gap: '6px' }}><Mail size={16}/> {selectedLead.contact_email}</p>
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>Teléfono</p>
                  <p style={{ fontWeight: 500, display: 'flex', alignItems: 'center', gap: '6px' }}><Phone size={16}/> {selectedLead.contact_phone || 'No especificado'}</p>
                </div>
              </div>

              <div style={{ marginBottom: '1.5rem', display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>Servicio de Interés</p>
                  <span className="badge badge-success">{selectedLead.service_interest || 'General'}</span>
                </div>
                <div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>Canal de Origen</p>
                  <span className="badge" style={{ backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)' }}>{formatSourceLabel(selectedLead.source)}</span>
                </div>
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Mensaje / Requerimiento</p>
                <div style={{ padding: '1rem', backgroundColor: 'var(--bg-primary)', borderRadius: 'var(--radius-md)', fontSize: '0.9rem', lineHeight: 1.6 }}>
                  {cleanDisplayText(selectedLead.message) || <i>El cliente no dejó un mensaje.</i>}
                </div>
              </div>

              {showQuoteForm && (
                <div style={{ backgroundColor: 'var(--bg-secondary)', padding: '1.5rem', borderRadius: 'var(--radius-md)', marginBottom: '1.5rem', border: '1px solid var(--border-color)' }}>
                  <h4 style={{ marginBottom: '1rem', color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}><FileText size={18}/> Generador de Cotización (PDF con QR)</h4>

                  <div className="form-group" style={{ marginBottom: '1rem' }}>
                    <label style={{ fontSize: '0.85rem' }}>Título de la Propuesta</label>
                    <input type="text" className="input-control" value={quoteTitle} onChange={e => setQuoteTitle(e.target.value)} placeholder="Ej. Suministro de Filtro Prensa FPA-1500" />
                  </div>

                  <div className="form-group" style={{ marginBottom: '1rem' }}>
                    <label style={{ fontSize: '0.85rem' }}>Valor Venta Subtotal (USD)</label>
                    <input type="number" className="input-control" value={quoteAmount} onChange={e => setQuoteAmount(e.target.value)} placeholder="Ej. 85000" />
                  </div>

                  <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                    <label style={{ fontSize: '0.85rem' }}>Descripción / Notas</label>
                    <textarea className="input-control" rows="2" value={quoteDesc} onChange={e => setQuoteDesc(e.target.value)} placeholder="Detalles extra..."></textarea>
                  </div>

                  <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={handleSendQuote} disabled={isQuoting}>
                    {isQuoting ? 'Generando PDF y Enviando...' : 'Confirmar y Emitir Cotización'}
                  </button>
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem', flexWrap: 'wrap' }}>
                {primaryRole === 'SUPER_ADMIN' && <button className="btn btn-ghost" onClick={() => deleteLead(selectedLead)}>Eliminar prospecto</button>}
                <button className="btn btn-ghost" onClick={() => { setSelectedLead(null); setShowQuoteForm(false); }}>Cerrar</button>
                {!showQuoteForm && (
                  <button className="btn" style={{ backgroundColor: 'var(--warning)', color: '#fff' }} onClick={() => setShowQuoteForm(true)}>
                    <FileText size={16}/> Generar Cotización
                  </button>
                )}
                <a
                  href={buildLeadWhatsAppUrl(selectedLead)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                  style={{ backgroundColor: '#25D366', color: '#fff', textDecoration: 'none' }}
                >
                  <MessageCircle size={16}/> WhatsApp Business
                </a>
                <a href={`mailto:${selectedLead.contact_email}`} className="btn btn-primary"><Mail size={16}/> Correo</a>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default LeadsPage;
