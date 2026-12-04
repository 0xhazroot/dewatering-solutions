import { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import { Mail, Briefcase, Clock, Building, MessageSquare, Trash2 } from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

const SOURCE_BADGES = {
  AI_AGENT: { label: 'Chat Web', bg: 'rgba(37,99,235,0.12)', color: '#2563eb' },
  CHAT_WEB: { label: 'Chat Web', bg: 'rgba(37,99,235,0.12)', color: '#2563eb' },
  WEB: { label: 'Formulario Web', bg: 'rgba(16,185,129,0.1)', color: '#10b981' },
  TRAINING_WEB: { label: 'Capacitaciones Web', bg: 'rgba(6,182,212,0.12)', color: '#0891b2' },
  REFERRAL: { label: 'Referido Comercial', bg: 'rgba(139,92,246,0.12)', color: '#8b5cf6' },
  EVENT: { label: 'Evento Minero', bg: 'rgba(245,158,11,0.12)', color: '#f59e0b' },
  RECOVERY: { label: 'Soporte de Acceso', bg: 'rgba(239,68,68,0.12)', color: '#ef4444' }
};

const cleanDisplayText = (value) =>
  String(value || '')
    .replace(/\s*\(vía Agente IA\)/gi, '')
    .replace(/\s*\(Lead IA\)/gi, '')
    .replace(/^\[Generado automáticamente por el Agente IA\]\s*/i, '')
    .trim();

const AdminRequestsPage = () => {
  const { primaryRole } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchRequests = useCallback(async () => {
    try {
      const res = await api.get('/leads');
      setRequests(res.data?.leads || res.data || []);
    } catch (err) {
      console.error('Error fetching requests:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.get('/leads')
      .then(res => { if (active) setRequests(res.data?.leads || res.data || []); })
      .catch(err => console.error('Error fetching requests:', err))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const handleRespond = (email, name) => {
    const subject = encodeURIComponent('Cotización y Atención Técnica - Dewatering Solutions');
    const body = encodeURIComponent(`Estimado(a) ${name},\n\nRecibimos su requerimiento técnico en Dewatering Solutions S.A.C.\n\n`);
    const url = `https://mail.google.com/mail/?view=cm&fs=1&tf=1&to=${email}&su=${subject}&body=${body}`;
    const width = 800;
    const height = 600;
    const left = (window.innerWidth - width) / 2;
    const top = (window.innerHeight - height) / 2;
    window.open(url, 'Responder', `width=${width},height=${height},top=${top},left=${left},scrollbars=yes,resizable=yes`);
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: '¿Eliminar solicitud?',
      text: 'Esta acción no se puede deshacer.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#94a3b8',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    });

    if (result.isConfirmed) {
      try {
        await api.delete(`/leads/${id}`);
        await fetchRequests();
        Swal.fire('Eliminado', 'La solicitud ha sido eliminada.', 'success');
      } catch (err) {
        Swal.fire('Error', err.response?.data?.error || 'No se pudo eliminar la solicitud.', 'error');
      }
    }
  };

  const handleViewMessage = (req) => {
    const sourceLabel = (SOURCE_BADGES[req.source] || SOURCE_BADGES.WEB).label;
    Swal.fire({
      title: 'Detalle del Requerimiento',
      html: `
        <div style="text-align: left; padding: 10px;">
          <p><strong>Empresa:</strong> ${cleanDisplayText(req.company_name) || 'No especificada'}</p>
          <p><strong>Canal de Origen:</strong> ${sourceLabel}</p>
          <p><strong>Interés:</strong> ${req.service_interest || 'General'}</p>
          <p><strong>Mensaje:</strong><br/> ${cleanDisplayText(req.message) || 'Sin mensaje adicional.'}</p>
        </div>
      `,
      confirmButtonText: 'Cerrar',
      confirmButtonColor: '#2563eb'
    });
  };

  return (
    <DashboardLayout title="Bandeja de Solicitudes" subtitle="Requerimientos comerciales y consultas recibidas desde el Portal Web">
      <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
            <tr>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Fecha / Canal</th>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Empresa / Contacto</th>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Servicio de Interés</th>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'right' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="4" style={{ padding: '2rem', textAlign: 'center' }}>Cargando solicitudes...</td></tr>
            ) : requests.length === 0 ? (
              <tr><td colSpan="4" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No hay solicitudes registradas.</td></tr>
            ) : requests.map(req => {
              const badge = SOURCE_BADGES[req.source] || SOURCE_BADGES.WEB;
              return (
                <tr key={req.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '1.25rem 1.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>
                      <Clock size={14} color="var(--accent-primary)"/> {new Date(req.created_at).toLocaleDateString('es-PE')}
                    </div>
                    <span className="badge" style={{ backgroundColor: badge.bg, color: badge.color, fontSize: '0.73rem' }}>
                      {badge.label}
                    </span>
                  </td>
                  <td style={{ padding: '1.25rem 1.5rem' }}>
                    <div style={{ fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Building size={16} /> {cleanDisplayText(req.company_name) || 'Corporación'}
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                      <Briefcase size={14} /> {cleanDisplayText(req.contact_name)} ({req.contact_email})
                    </div>
                  </td>
                  <td style={{ padding: '1.25rem 1.5rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    {req.service_interest || 'Separación Sólido-Líquido'}
                  </td>
                  <td style={{ padding: '1.25rem 1.5rem', textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                      <button onClick={() => handleViewMessage(req)} className="btn-ghost" title="Leer Mensaje" style={{ padding: '0.5rem', borderRadius: '8px' }}>
                        <MessageSquare size={18} color="var(--accent-primary)" />
                      </button>
                      {primaryRole === 'SUPER_ADMIN' && (
                        <button onClick={() => handleDelete(req.id)} className="btn-ghost" title="Eliminar" style={{ padding: '0.5rem', borderRadius: '8px' }}>
                          <Trash2 size={18} color="var(--danger)" />
                        </button>
                      )}
                      <button onClick={() => handleRespond(req.contact_email, req.contact_name)} className="btn" style={{ padding: '0.5rem 1rem', backgroundColor: 'var(--accent-primary)', color: 'white', borderRadius: '8px', fontSize: '0.85rem' }}>
                        <Mail size={16} /> Responder
                      </button>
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

export default AdminRequestsPage;
