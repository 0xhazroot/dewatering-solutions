import { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import { Download, CheckCircle, XCircle, Clock } from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../../services/api.js';

const ACTIONABLE_STATUSES = new Set(['SENT', 'DRAFT', 'VIEWED', 'PENDING']);

const ClientQuotationsPage = () => {
  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchQuotations = useCallback(async () => {
    try {
      const response = await api.get('/quotations');
      setQuotations(response.data.quotations || response.data || []);
    } catch (err) {
      console.error('Error fetching quotations:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.get('/quotations')
      .then(res => { if (active) setQuotations(res.data.quotations || res.data || []); })
      .catch(err => console.error('Error fetching quotations:', err))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const handleApprove = async (id) => {
    try {
      await api.patch(`/quotations/${id}/status`, { status: 'APPROVED' });
      await fetchQuotations();
      Swal.fire({
        title: 'Cotización Aprobada',
        text: 'Su aprobación ha quedado registrada con trazabilidad digital. Nuestro equipo iniciará la coordinación del proyecto.',
        icon: 'success',
        background: 'var(--bg-primary)',
        color: 'var(--text-primary)',
        confirmButtonColor: '#10b981'
      });
    } catch {
      Swal.fire('Error', 'No se pudo aprobar la cotización.', 'error');
    }
  };

  const handleReject = async (id) => {
    try {
      await api.patch(`/quotations/${id}/status`, { status: 'REJECTED' });
      await fetchQuotations();
      Swal.fire({
        title: 'Cotización Observada / Rechazada',
        text: 'Hemos notificado al ingeniero comercial para ajustar la propuesta técnica.',
        icon: 'info',
        background: 'var(--bg-primary)',
        color: 'var(--text-primary)',
        confirmButtonColor: '#2563eb'
      });
    } catch {
      Swal.fire('Error', 'No se pudo actualizar la cotización.', 'error');
    }
  };

  const handleDownload = async (q) => {
    Swal.fire({
      title: 'Generando PDF Oficial...',
      text: 'Verificando firma y sello QR...',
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
      Swal.fire('Error', 'No se pudo descargar el PDF oficial.', 'error');
    }
  };

  const renderStatusBadge = (status) => {
    if (status === 'APPROVED') {
      return <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--success)', backgroundColor: 'rgba(16,185,129,0.1)', padding: '0.35rem 0.75rem', borderRadius: '20px' }}><CheckCircle size={14}/> Aprobada</span>;
    }
    if (status === 'REJECTED') {
      return <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--danger)', backgroundColor: 'rgba(239,68,68,0.1)', padding: '0.35rem 0.75rem', borderRadius: '20px' }}><XCircle size={14}/> Rechazada</span>;
    }
    return <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--warning)', backgroundColor: 'rgba(245,158,11,0.12)', padding: '0.35rem 0.75rem', borderRadius: '20px' }}><Clock size={14}/> Pendiente de Revisión</span>;
  };

  return (
    <DashboardLayout title="Mis Cotizaciones" subtitle="Evaluación y aprobación de propuestas técnico-comerciales">
      <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
            <tr>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Código / Emisión</th>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Detalle de Propuesta</th>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Inversión Total</th>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Estado</th>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'right' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  Cargando sus cotizaciones...
                </td>
              </tr>
            ) : quotations.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  No registra cotizaciones emitidas para su cuenta corporativa aún.
                </td>
              </tr>
            ) : quotations.map(q => {
              const symbol = q.currency === 'PEN' ? 'S/.' : 'USD $';
              return (
                <tr key={q.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '1.25rem 1.5rem' }}>
                    <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>{q.quotation_number}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      Emitida: {q.created_at ? new Date(q.created_at).toLocaleDateString('es-PE') : '—'}
                    </div>
                  </td>
                  <td style={{ padding: '1.25rem 1.5rem' }}>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{q.title}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      Vigencia: {q.valid_until ? new Date(q.valid_until).toLocaleDateString('es-PE') : '15 días calendario'}
                    </div>
                  </td>
                  <td style={{ padding: '1.25rem 1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {symbol} {Number(q.total || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </td>
                  <td style={{ padding: '1.25rem 1.5rem' }}>
                    {renderStatusBadge(q.status)}
                  </td>
                  <td style={{ padding: '1.25rem 1.5rem', textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', alignItems: 'center' }}>
                      <button onClick={() => handleDownload(q)} className="btn-outline" title="Descargar PDF Oficial con QR" style={{ padding: '0.45rem 0.85rem', borderRadius: '8px' }}>
                        <Download size={16} /> PDF + QR
                      </button>
                      {ACTIONABLE_STATUSES.has(q.status) && (
                        <>
                          <button onClick={() => handleApprove(q.id)} className="btn" style={{ padding: '0.48rem 0.95rem', backgroundColor: 'var(--success)', color: 'white', borderRadius: '8px', fontSize: '0.82rem' }}>
                            Aprobar
                          </button>
                          <button onClick={() => handleReject(q.id)} className="btn" style={{ padding: '0.48rem 0.95rem', backgroundColor: 'transparent', border: '1px solid var(--danger)', color: 'var(--danger)', borderRadius: '8px', fontSize: '0.82rem' }}>
                            Rechazar
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
};

export default ClientQuotationsPage;
