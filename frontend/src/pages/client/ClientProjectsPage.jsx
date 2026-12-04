import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, MessageCircle } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import api from '../../services/api.js';

const STATUSES = {
  PLANNING: ['Planificación', 'warning'],
  IN_PROGRESS: ['En Ejecución', 'info'],
  COMPLETED: ['Liberado', 'success'],
  CANCELLED: ['Cancelado', 'neutral']
};

function formatDate(date) {
  return date ? new Date(date.slice(0, 10) + 'T12:00:00').toLocaleDateString('es-PE') : '—';
}

export default function ClientProjectsPage() {
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.get('/projects', { signal: controller.signal })
      .then(({ data }) => setProjects(data.projects || []))
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, []);

  return (
    <DashboardLayout title="Mis Proyectos" subtitle="Consulta el estado y los entregables de tus proyectos">
      {error && <p role="alert">No se pudieron cargar tus proyectos.</p>}
      {!error && !projects && <p role="status">Cargando proyectos…</p>}
      {projects?.length === 0 && <p>Todavía no tienes proyectos asignados.</p>}
      <div className="catalog-grid">
        {projects?.map(project => {
          const [status, tone] = STATUSES[project.status] || ['Estado por confirmar', 'neutral'];
          const message = encodeURIComponent(`Hola, consulto por el proyecto ${project.project_number} · ${project.title}.`);
          const documents = new URLSearchParams({ proyecto: project.project_number });
          return (
            <article className="card operations-section" key={project.id}>
              <div className="section-toolbar">
                <span className="catalog-label">{project.project_number}</span>
                <span className={`quotation-status quotation-status--${tone}`}>{status}</span>
              </div>
              <h2>{project.title}</h2>
              {project.description && <p>{project.description}</p>}
              <dl className="dashboard-list">
                <div><dt>Inicio</dt><dd>{formatDate(project.start_date)}</dd></div>
                <div><dt>Término</dt><dd>{formatDate(project.end_date)}</dd></div>
                {project.engineer_name && <div><dt>Responsable</dt><dd>{project.engineer_name}</dd></div>}
              </dl>
              <div className="section-toolbar">
                <Link className="btn btn-ghost" to={`/client/documents?${documents}`}><FileText size={16} /> Ver entregables</Link>
                <a className="btn btn-ghost" href={`https://wa.me/51956710062?text=${message}`} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Consultar</a>
              </div>
            </article>
          );
        })}
      </div>
    </DashboardLayout>
  );
}
