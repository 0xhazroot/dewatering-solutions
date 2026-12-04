import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { Activity, FileText, ShieldCheck, ArrowRight, CheckCircle, Clock } from 'lucide-react';
import api from '../../services/api.js';

const ClientDashboardPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [documentsCount, setDocumentsCount] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      api.get('/projects'),
      api.get('/quotations'),
      api.get('/documents')
    ]).then(([projRes, quotRes, docRes]) => {
      if (!active) return;
      if (projRes.status === 'fulfilled') setProjects(projRes.value.data?.projects || []);
      if (quotRes.status === 'fulfilled') setQuotations(quotRes.value.data?.quotations || []);
      if (docRes.status === 'fulfilled') {
        const docs = docRes.value.data?.documents || [];
        setDocumentsCount(docs.length);
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const activeProjectsCount = projects.filter(p => p.status !== 'COMPLETED' && p.status !== 'CANCELLED').length;
  const pendingQuotesCount = quotations.filter(q => q.status === 'SENT' || q.status === 'DRAFT' || q.status === 'PENDING').length;

  return (
    <DashboardLayout
      title={`Portal de Clientes — ${user?.company || 'Unidad Minera'}`}
      subtitle={`Bienvenido(a), ${user?.full_name || user?.nombre_completo || user?.email || 'Área de Cliente'}`}
    >
      <div className="grid-3" style={{ marginBottom: '2rem' }}>
        <div className="card stat-card hover-float" onClick={() => navigate('/client/projects')} style={{ cursor: 'pointer' }}>
          <div className="stat-icon" style={{ backgroundColor: 'rgba(37,99,235,0.1)' }}>
            <Activity size={24} color="#2563eb" />
          </div>
          <div className="stat-info">
            <p>Proyectos Activos</p>
            <h3>{loading ? '…' : activeProjectsCount}</h3>
          </div>
          <ArrowRight size={18} color="var(--text-secondary)" style={{ marginLeft: 'auto' }} />
        </div>

        <div className="card stat-card hover-float" onClick={() => navigate('/client/quotations')} style={{ cursor: 'pointer' }}>
          <div className="stat-icon" style={{ backgroundColor: 'rgba(245,158,11,0.12)' }}>
            <FileText size={24} color="#f59e0b" />
          </div>
          <div className="stat-info">
            <p>Cotizaciones por Revisar</p>
            <h3>{loading ? '…' : pendingQuotesCount}</h3>
          </div>
          <ArrowRight size={18} color="var(--text-secondary)" style={{ marginLeft: 'auto' }} />
        </div>

        <div className="card stat-card hover-float" onClick={() => navigate('/client/documents')} style={{ cursor: 'pointer' }}>
          <div className="stat-icon" style={{ backgroundColor: 'rgba(139,92,246,0.12)' }}>
            <ShieldCheck size={24} color="#8b5cf6" />
          </div>
          <div className="stat-info">
            <p>Dossieres y Certificados ISO</p>
            <h3>{loading ? '…' : documentsCount ?? '—'}</h3>
          </div>
          <ArrowRight size={18} color="var(--text-secondary)" style={{ marginLeft: 'auto' }} />
        </div>
      </div>

      <div className="grid-2">
        <div className="card" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.08rem' }}>Mis Proyectos Recientes</h3>
            <button className="btn-ghost" onClick={() => navigate('/client/projects')} style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}>
              Ver todos
            </button>
          </div>
          {projects.length === 0 ? (
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>No registra proyectos activos aún.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {projects.slice(0, 3).map(p => (
                <div
                  key={p.id}
                  onClick={() => navigate('/client/projects')}
                  style={{ padding: '1rem', borderRadius: 12, backgroundColor: 'var(--bg-primary)', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}
                >
                  <div>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--accent-primary)' }}>{p.project_number}</span>
                    <div style={{ fontWeight: 600, fontSize: '0.92rem', marginTop: 2 }}>{p.title}</div>
                  </div>
                  {p.status === 'COMPLETED' ? (
                    <span className="badge badge-success"><CheckCircle size={13} /> Liberado</span>
                  ) : (
                    <span className="badge" style={{ backgroundColor: 'rgba(245,158,11,0.12)', color: 'var(--warning)' }}><Clock size={13} /> Activo</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.08rem' }}>Cotizaciones Recientes</h3>
            <button className="btn-ghost" onClick={() => navigate('/client/quotations')} style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}>
              Gestionar
            </button>
          </div>
          {quotations.length === 0 ? (
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>Sin cotizaciones pendientes.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {quotations.slice(0, 3).map(q => (
                <div
                  key={q.id}
                  onClick={() => navigate('/client/quotations')}
                  style={{ padding: '1rem', borderRadius: 12, backgroundColor: 'var(--bg-primary)', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}
                >
                  <div>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--accent-primary)' }}>{q.quotation_number}</span>
                    <div style={{ fontWeight: 600, fontSize: '0.92rem', marginTop: 2 }}>{q.title}</div>
                  </div>
                  <strong style={{ fontSize: '0.9rem', whiteSpace: 'nowrap' }}>
                    {q.currency === 'PEN' ? 'S/.' : '$'} {Number(q.total || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default ClientDashboardPage;
