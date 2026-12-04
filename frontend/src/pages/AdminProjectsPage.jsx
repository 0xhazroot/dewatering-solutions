import { useEffect, useState } from 'react';
import { Download, FilePlus, Plus, Trash2 } from 'lucide-react';
import Swal from 'sweetalert2';
import DashboardLayout from '../components/DashboardLayout.jsx';
import FormDialog from '../components/FormDialog.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../services/api.js';
import { downloadDocument } from '../services/downloadDocument.js';

const STATUS = { PLANNING: 'Planificación', IN_PROGRESS: 'En Ejecución', COMPLETED: 'Liberado' };
const CATEGORIES = { REPORT: 'Informe o dossier', CERTIFICATE: 'Certificado', MANUAL: 'Manual', DATASHEET: 'Ficha técnica' };

export default function AdminProjectsPage() {
  const { primaryRole } = useAuth();
  const [data, setData] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const canDelete = primaryRole === 'SUPER_ADMIN';

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([api.get('/projects', options), api.get('/users/clients', options), api.get('/documents', options)])
      .then(([projects, clients, documents]) => {
        setData({ projects: projects.data.projects, clients: clients.data.clients, documents: documents.data.documents });
        setLoadError('');
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError('No se pudo cargar la información de Operaciones.');
      });
    return () => controller.abort();
  }, [refresh]);

  const openDialog = (type, project) => {
    setFormError('');
    setDialog({ type, project });
  };

  const submit = async event => {
    event.preventDefault();
    setBusy(true);
    setFormError('');
    const values = new FormData(event.currentTarget);
    try {
      if (dialog.type === 'upload') {
        const fields = Object.fromEntries(values);
        if (!fields.project_id && fields.is_public !== 'true') {
          setFormError('Asocia el entregable privado a un proyecto.');
          return;
        }
        await api.post('/documents/upload', values);
      } else if (dialog.type === 'status') {
        await api.put(`/projects/${dialog.project.id}`, { status: values.get('status') });
      } else {
        const project = Object.fromEntries(values);
        if (project.start_date && project.end_date && project.end_date < project.start_date) {
          setFormError('La fecha de término debe ser igual o posterior a la de inicio.');
          return;
        }
        await api.post('/projects', project);
      }
      setDialog(null);
      setRefresh(value => value + 1);
    } catch (error) {
      setFormError(error.response?.data?.error || 'No se pudieron guardar los cambios.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (resource, record) => {
    const confirmation = await Swal.fire({
      title: resource === 'projects' ? '¿Eliminar proyecto?' : '¿Eliminar documento?',
      text: resource === 'projects' ? 'Los entregables asociados quedarán sin proyecto.' : record.title,
      icon: 'warning', showCancelButton: true, confirmButtonText: 'Eliminar', cancelButtonText: 'Cancelar'
    });
    if (!confirmation.isConfirmed) return;
    try {
      await api.delete(`/${resource}/${record.id}`);
      setRefresh(value => value + 1);
    } catch (error) {
      Swal.fire('No se pudo eliminar', error.response?.data?.error || 'Intenta nuevamente.', 'error');
    }
  };

  const projects = data?.projects || [];
  const term = search.trim().toLowerCase();
  const filtered = projects.filter(project =>
    (status === 'ALL' || project.status === status) &&
    [project.title, project.project_number, project.client_company, project.client_name]
      .some(value => value?.toLowerCase().includes(term))
  );

  return (
    <DashboardLayout title="Proyectos y Entregables" subtitle="Organiza los proyectos y comparte sus documentos con el cliente">
      <div className="section-toolbar">
        <button className="btn btn-primary" onClick={() => openDialog('project')} disabled={!data?.clients.length}><Plus size={18} /> Nuevo Proyecto</button>
        <button className="btn btn-ghost" onClick={() => openDialog('upload')} disabled={!data}><FilePlus size={18} /> Subir Entregable o Dossier PDF</button>
        {data && !data.clients.length && <p>No hay cuentas de cliente activas.</p>}
      </div>
      {loadError && <p role="alert">{loadError} <button className="btn btn-ghost" onClick={() => setRefresh(value => value + 1)}>Reintentar</button></p>}
      {!data && !loadError && <p role="status">Cargando proyectos y entregables…</p>}
      {data && <>
        <section className="card operations-section">
          <h2>Proyectos</h2>
          <div className="section-toolbar">
            <input className="input-control" type="search" aria-label="Buscar proyecto" placeholder="Buscar proyecto o cliente" value={search} onChange={event => setSearch(event.target.value)} />
            <select className="input-control" aria-label="Estado del proyecto" value={status} onChange={event => setStatus(event.target.value)}>
              <option value="ALL">Todos los estados</option>
              {Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          {filtered.length ? <div className="operations-table"><table>
            <thead><tr><th>Proyecto</th><th>Cliente</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>{filtered.map(project => <tr key={project.id}>
              <td><strong>{project.title}</strong><br /><small>{project.project_number}</small></td>
              <td>{project.client_company || project.client_name || 'Sin asignar'}</td>
              <td>{STATUS[project.status] || 'Otro estado'}</td>
              <td><div className="section-toolbar">
                <button className="btn btn-ghost" onClick={() => openDialog('status', project)}>Cambiar estado</button>
                <button className="btn btn-ghost" onClick={() => openDialog('upload', project)}>Subir entregable</button>
                {canDelete && <button className="btn btn-ghost" aria-label={`Eliminar ${project.title}`} onClick={() => remove('projects', project)}><Trash2 size={17} /></button>}
              </div></td>
            </tr>)}</tbody>
          </table></div> : <p>No hay proyectos que coincidan con la búsqueda.</p>}
        </section>
        <section className="card operations-section">
          <h2>Documentos registrados</h2>
          {data.documents.length ? <div className="operations-table"><table>
            <thead><tr><th>Documento</th><th>Proyecto</th><th>Categoría</th><th>Visibilidad</th><th>Acciones</th></tr></thead>
            <tbody>{data.documents.map(doc => <tr key={doc.id}>
              <td><strong>{doc.title}</strong></td>
              <td>{doc.project_number || 'Sin proyecto'}</td>
              <td>{CATEGORIES[doc.category] || 'Otro documento'}</td>
              <td>{doc.is_public ? 'Público' : 'Privado'}</td>
              <td><div className="section-toolbar">
                <button className="btn btn-ghost" onClick={() => downloadDocument(doc.id, doc.title, doc.file_type || 'pdf').catch(() => Swal.fire('Descarga no disponible', 'No se pudo descargar el documento.', 'error'))}><Download size={17} /> Descargar</button>
                {canDelete && <button className="btn btn-ghost" aria-label={`Eliminar ${doc.title}`} onClick={() => remove('documents', doc)}><Trash2 size={17} /></button>}
              </div></td>
            </tr>)}</tbody>
          </table></div> : <p>Todavía no hay entregables registrados.</p>}
        </section>
      </>}
      {dialog && <FormDialog title={{ project: 'Nuevo Proyecto', status: 'Cambiar estado del proyecto', upload: 'Subir Entregable o Dossier PDF' }[dialog.type]} onClose={() => setDialog(null)} busy={busy}>
        <form className="operations-form" onSubmit={submit}>
          {dialog.type !== 'status' && <>
            <label>Título<input className="input-control" name="title" required maxLength={255} /></label>
            <label>Descripción<textarea className="input-control" name="description" rows={3} /></label>
          </>}
          {dialog.type === 'project' && <>
            <label>Cliente<select className="input-control" name="client_id" required defaultValue="">
              <option value="" disabled>Seleccione una cuenta</option>
              {data.clients.map(client => <option key={client.id} value={client.id}>{client.company || client.full_name} · {client.email}</option>)}
            </select></label>
            <label>Fecha de inicio<input className="input-control" name="start_date" type="date" /></label>
            <label>Fecha de término<input className="input-control" name="end_date" type="date" /></label>
          </>}
          {dialog.type !== 'upload' && <label>Estado<select className="input-control" name="status" defaultValue={dialog.project?.status || 'PLANNING'}>
            {Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>}
          {dialog.type === 'upload' && <>
            <label>Archivo PDF<input className="input-control" name="file" type="file" accept="application/pdf,.pdf" required /></label>
            <label>Categoría<select className="input-control" name="category">
              {Object.entries(CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <label>Proyecto<select className="input-control" name="project_id" defaultValue={dialog.project?.id || ''}>
              <option value="">Sin proyecto</option>
              {projects.map(project => <option key={project.id} value={project.id}>{project.project_number} · {project.title}</option>)}
            </select></label>
            <label><input type="checkbox" name="is_public" value="true" /> Permitir descarga pública</label>
          </>}
          {formError && <p role="alert">{formError}</p>}
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </form>
      </FormDialog>}
    </DashboardLayout>
  );
}
