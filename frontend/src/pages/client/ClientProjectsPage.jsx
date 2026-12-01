import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import { Clock, CheckCircle, FileText, Activity, MessageCircle } from 'lucide-react';
import api from '../../services/api.js';

const DEFAULT_ACTIVE = [
  {
    id: 'PRJ-2026-041',
    project_number: 'PRJ-2026-041',
    title: 'Optimización de Reología y Filtración de Relaves',
    location: 'Planta Concentradora',
    status: 'IN_PROGRESS',
    progress: 68,
    engineer: 'Jorge Ramírez',
    phases: [
      { name: 'Inspección y Diagnóstico en Terreno', status: 'completed', date: '15-May-2026' },
      { name: 'Toma de Muestras y Pruebas MCR', status: 'completed', date: '22-May-2026' },
      { name: 'Ajuste de Ciclo y Dosificación de Polímero', status: 'current', date: 'En curso' },
      { name: 'Entrega de Dossier e Informe Final', status: 'pending', date: 'Programado' }
    ]
  }
];

const ClientProjectsPage = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.get('/projects')
      .then(res => {
        if (!active) return;
        const rows = res.data?.projects || [];
        setProjects(rows);
      })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const mappedProjects = projects.length > 0
    ? projects.map(p => ({
        id: p.project_number || `PRJ-${p.id}`,
        project_number: p.project_number || `PRJ-${p.id}`,
        title: p.title,
        description: p.description,
        location: p.client_company || 'Unidad Minera Titular',
        status: p.status || 'IN_PROGRESS',
        progress: p.status === 'COMPLETED' ? 100 : p.status === 'PLANNING' ? 25 : 68,
        engineer: p.engineer_name || 'Jorge Ramírez',
        endDate: p.end_date ? new Date(p.end_date).toLocaleDateString('es-PE') : 'En ejecución',
        phases: [
          { name: 'Ingeniería de Detalle y Protocolos QA/QC', status: 'completed', date: p.start_date ? new Date(p.start_date).toLocaleDateString('es-PE') : 'Completado' },
          { name: 'Ejecución Electromecánica / Pruebas de Planta', status: p.status === 'COMPLETED' ? 'completed' : 'current', date: p.status === 'COMPLETED' ? 'Completado' : 'Activo' },
          { name: 'Liberación y Emisión de Dossier ISO 9001', status: p.status === 'COMPLETED' ? 'completed' : 'pending', date: p.end_date ? new Date(p.end_date).toLocaleDateString('es-PE') : 'Programado' }
        ]
      }))
    : DEFAULT_ACTIVE;

  const activeProjects = mappedProjects.filter(p => p.status !== 'COMPLETED' && p.status !== 'CANCELLED');
  const completedProjects = mappedProjects.filter(p => p.status === 'COMPLETED');

  const contactEngineer = (project) => {
    const text = encodeURIComponent(
      `Hola equipo de Ingeniería de Dewatering Solutions, consulto sobre el avance del proyecto *${project.project_number} - ${project.title}*.`
    );
    window.open(`https://wa.me/51956710062?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <DashboardLayout title="Mis Proyectos" subtitle="Seguimiento técnico y control QA/QC de servicios contratados">
      {loading ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
          Cargando proyectos asignados...
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          <div>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
              <Activity size={20} color="var(--accent-primary)" /> Proyectos en Ejecución ({activeProjects.length})
            </h2>
            {activeProjects.length === 0 ? (
              <div className="card" style={{ padding: '2rem', color: 'var(--text-secondary)' }}>
                No tiene proyectos en ejecución activa en este momento.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))' }}>
                {activeProjects.map(project => (
                  <div key={project.id} className="card" style={{ padding: '1.5rem', borderRadius: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem', gap: '0.5rem' }}>
                      <div>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent-primary)', backgroundColor: 'var(--accent-light)', padding: '0.25rem 0.6rem', borderRadius: '20px' }}>
                          {project.project_number}
                        </span>
                        <h3 style={{ fontSize: '1.1rem', marginTop: '0.75rem', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>{project.title}</h3>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{project.location}</p>
                      </div>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--warning)', backgroundColor: 'rgba(245, 158, 11, 0.12)', padding: '0.35rem 0.75rem', borderRadius: '8px' }}>
                        {project.status === 'PLANNING' ? 'Planificación' : 'En Ejecución'}
                      </span>
                    </div>

                    <div style={{ margin: '1.25rem 0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.5rem', fontWeight: 600 }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Avance Físico</span>
                        <span style={{ color: 'var(--accent-primary)' }}>{project.progress}%</span>
                      </div>
                      <div style={{ height: '8px', background: 'var(--bg-primary)', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{ width: `${project.progress}%`, height: '100%', background: 'var(--accent-gradient)', borderRadius: '4px' }}></div>
                      </div>
                    </div>

                    <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                      <h4 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.9rem', fontWeight: 600 }}>Hitos de Ingeniería</h4>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                        {project.phases.map((phase, idx) => (
                          <div key={idx} style={{ display: 'flex', gap: '0.85rem', alignItems: 'center' }}>
                            <div>
                              {phase.status === 'completed' ? <CheckCircle size={17} color="var(--success)" /> :
                               phase.status === 'current' ? <Clock size={17} color="var(--warning)" /> :
                               <div style={{ width: 14, height: 14, borderRadius: '50%', border: '2px solid var(--border-color)', margin: '2px' }}></div>}
                            </div>
                            <div style={{ flex: 1 }}>
                              <p style={{ fontSize: '0.84rem', margin: 0, color: phase.status === 'pending' ? 'var(--text-secondary)' : 'var(--text-primary)', fontWeight: phase.status === 'current' ? 600 : 400 }}>
                                {phase.name}
                              </p>
                            </div>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{phase.date}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div style={{ marginTop: '1.4rem', padding: '0.95rem 1rem', backgroundColor: 'var(--bg-primary)', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                      <div>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0 }}>Ingeniero Residente</p>
                        <p style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>Ing. {project.engineer}</p>
                      </div>
                      <button className="btn-outline" onClick={() => contactEngineer(project)} style={{ fontSize: '0.8rem', padding: '0.45rem 0.9rem' }}>
                        <MessageCircle size={15} /> Contactar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
              <CheckCircle size={20} color="var(--success)" /> Proyectos Liberados e Historial QA/QC
            </h2>
            <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
                  <tr>
                    <th style={{ padding: '1rem 1.5rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Código</th>
                    <th style={{ padding: '1rem 1.5rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Proyecto / Alcance</th>
                    <th style={{ padding: '1rem 1.5rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Operación</th>
                    <th style={{ padding: '1rem 1.5rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Cierre</th>
                    <th style={{ padding: '1rem 1.5rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Entregable</th>
                  </tr>
                </thead>
                <tbody>
                  {completedProjects.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                        Aún no registra proyectos cerrados en el histórico.
                      </td>
                    </tr>
                  ) : completedProjects.map(proj => (
                    <tr key={proj.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '1rem 1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>{proj.project_number}</td>
                      <td style={{ padding: '1rem 1.5rem' }}>
                        <div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{proj.title}</div>
                        <div style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>Liberado bajo ISO 9001:2015</div>
                      </td>
                      <td style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)' }}>{proj.location}</td>
                      <td style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)' }}>{proj.endDate}</td>
                      <td style={{ padding: '1rem 1.5rem' }}>
                        <button
                          className="btn-ghost"
                          onClick={() => navigate('/client/documents')}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.82rem', color: 'var(--accent-primary)', padding: '0.45rem 0.85rem' }}
                        >
                          <FileText size={15} /> Ver Dossier
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default ClientProjectsPage;
