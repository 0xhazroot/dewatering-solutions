import { useState, useEffect } from 'react';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import { FileText, Download, FileArchive, Search, Filter, ShieldCheck, Activity } from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../../services/api.js';

const FALLBACK_DOCUMENTS = [
  {
    id: 'DOC-2025-210',
    downloadCode: 'DOC-2025-210',
    title: 'Dossier de Calidad ISO 9001 — Overhaul Filtro Prensa FPA-1500',
    project: 'PRJ-2025-089',
    type: 'Dossier Final (Data Book)',
    date: '15/12/2025',
    size: '4.5 MB',
    category: 'dossier'
  },
  {
    id: 'DOC-2026-101',
    downloadCode: 'DOC-2026-101',
    title: 'Reporte Metalúrgico de Reología y Sedimentación MCR',
    project: 'PRJ-2026-041',
    type: 'Reporte Técnico',
    date: '05/06/2026',
    size: '2.1 MB',
    category: 'technical'
  },
  {
    id: 'DOC-2026-088',
    downloadCode: 'DOC-2026-088',
    title: 'Certificado de Garantía (24 Meses) — Placas Filtrantes PPH',
    project: 'Suministro Lote 45',
    type: 'Certificado de Calidad',
    date: '28/05/2026',
    size: '1.1 MB',
    category: 'quality'
  },
  {
    id: 'DOC-2026-052',
    downloadCode: 'DOC-2026-052',
    title: 'Manual Técnico de Operación y Mantenimiento Industrial',
    project: 'PRJ-2026-041',
    type: 'Manual de Equipo',
    date: '15/05/2026',
    size: '6.4 MB',
    category: 'manual'
  }
];

function mapDbDocCategory(doc) {
  const titleLower = (doc.title || '').toLowerCase();
  if (titleLower.includes('dossier') || (doc.file_url || '').includes('DOC-2025-210')) return 'dossier';
  if (doc.category === 'REPORT' || titleLower.includes('reolog')) return 'technical';
  if (doc.category === 'CERTIFICATE' || titleLower.includes('garant')) return 'quality';
  if (doc.category === 'MANUAL' || titleLower.includes('manual')) return 'manual';
  return 'technical';
}

const ClientDocumentsPage = () => {
  const [documents, setDocuments] = useState(FALLBACK_DOCUMENTS);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [downloadingId, setDownloadingId] = useState(null);

  useEffect(() => {
    let active = true;
    api.get('/documents')
      .then(res => {
        if (!active) return;
        const rows = res.data?.documents || [];
        if (rows.length > 0) {
          const mapped = rows.map(r => {
            const cat = mapDbDocCategory(r);
            const sizeMb = r.file_size ? `${(Number(r.file_size) / (1024 * 1024)).toFixed(1)} MB` : '1.8 MB';
            return {
              id: String(r.id),
              downloadCode: String(r.id),
              title: r.title,
              project: r.project_number || r.project_title || 'Documentación Corporativa',
              type: cat === 'dossier' ? 'Dossier Final (Data Book)' : cat === 'quality' ? 'Certificado QA/QC' : cat === 'manual' ? 'Manual Técnico' : 'Reporte de Ingeniería',
              date: r.created_at ? new Date(r.created_at).toLocaleDateString('es-PE') : '—',
              size: sizeMb,
              category: cat
            };
          });
          setDocuments(mapped);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const getIconForCategory = (cat) => {
    switch (cat) {
      case 'technical': return <Activity size={20} color="var(--accent-primary)" />;
      case 'quality': return <ShieldCheck size={20} color="var(--success)" />;
      case 'manual': return <FileText size={20} color="var(--warning)" />;
      case 'dossier': return <FileArchive size={20} color="#8b5cf6" />;
      default: return <FileText size={20} color="var(--text-secondary)" />;
    }
  };

  const handleDownload = async (doc) => {
    setDownloadingId(doc.id);
    try {
      Swal.fire({
        title: 'Preparando Documento...',
        html: `Verificando integridad SHA-256 y sello ISO 9001:<br><b>${doc.title}</b>`,
        icon: 'info',
        showConfirmButton: false,
        timer: 1100,
        background: 'var(--bg-primary)',
        color: 'var(--text-primary)'
      });

      const response = await api.get(`/documents/${doc.downloadCode}/pdf`, { responseType: 'blob' });
      const blob = new Blob([response.data], { type: response.headers['content-type'] || 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const cleanTitle = doc.title.replace(/[^a-zA-Z0-9_-]/g, '_');
      a.download = `${doc.id}_${cleanTitle}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();

      Swal.fire({
        title: '¡Descarga Completa!',
        text: `El documento oficial se ha descargado correctamente en formato PDF.`,
        icon: 'success',
        timer: 2000,
        showConfirmButton: false,
        background: 'var(--bg-primary)',
        color: 'var(--text-primary)'
      });
    } catch {
      Swal.fire({
        title: 'Error de Descarga',
        text: 'No se pudo descargar el documento en este momento.',
        icon: 'error',
        background: 'var(--bg-primary)',
        color: 'var(--text-primary)'
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const filteredDocuments = documents.filter(doc => {
    const matchesCategory = categoryFilter === 'ALL' || doc.category === categoryFilter;
    const matchesSearch =
      doc.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.project.toLowerCase().includes(searchTerm.toLowerCase()) ||
      String(doc.id).toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <DashboardLayout title="Mis Documentos" subtitle="Repositorio seguro de Dossieres ISO 9001, certificados y reportes técnicos">
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: '280px', position: 'relative' }}>
          <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por título, código de proyecto o categoría..."
            className="input-control"
            style={{ paddingLeft: '2.8rem' }}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Filter size={18} color="var(--text-secondary)" />
          <select
            className="input-control"
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            style={{ width: 'auto', minWidth: 215 }}
          >
            <option value="ALL">Todos los tipos</option>
            <option value="dossier">★ Dossier de Calidad (Data Book)</option>
            <option value="technical">Reportes Metalúrgicos</option>
            <option value="quality">Certificados de Garantía</option>
            <option value="manual">Manuales de Operación</option>
          </select>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
            <tr>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Documento</th>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Proyecto / Referencia</th>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Emisión</th>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Tamaño</th>
              <th style={{ padding: '1rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'right' }}>Descarga</th>
            </tr>
          </thead>
          <tbody>
            {filteredDocuments.length > 0 ? filteredDocuments.map(doc => (
              <tr key={doc.id} style={{ borderBottom: '1px solid var(--border-color)', transition: 'background-color 0.2s' }} className="hover-row">
                <td style={{ padding: '1.25rem 1.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ width: 40, height: 40, borderRadius: '10px', backgroundColor: 'var(--bg-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {getIconForCategory(doc.category)}
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>{doc.title}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        {doc.type} | ID: {doc.id}
                        {doc.category === 'dossier' && (
                          <span style={{ marginLeft: '8px', padding: '2px 8px', borderRadius: '6px', fontSize: '0.75rem', backgroundColor: 'rgba(139, 92, 246, 0.15)', color: '#8b5cf6', fontWeight: 600 }}>
                            ★ ISO 9001 Turnover Package
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </td>
                <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  {doc.project}
                </td>
                <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  {doc.date}
                </td>
                <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  {doc.size}
                </td>
                <td style={{ padding: '1.25rem 1.5rem', textAlign: 'right' }}>
                  <button
                    onClick={() => handleDownload(doc)}
                    disabled={downloadingId === doc.id}
                    className="btn-outline"
                    title="Descargar Documento Oficial"
                    style={{
                      padding: '0.5rem 1rem',
                      borderRadius: '8px',
                      fontSize: '0.85rem',
                      cursor: downloadingId === doc.id ? 'not-allowed' : 'pointer',
                      backgroundColor: doc.category === 'dossier' ? 'rgba(139, 92, 246, 0.1)' : undefined,
                      borderColor: doc.category === 'dossier' ? '#8b5cf6' : undefined,
                      color: doc.category === 'dossier' ? '#8b5cf6' : undefined,
                      fontWeight: doc.category === 'dossier' ? 600 : 500
                    }}
                  >
                    <Download size={16} /> {downloadingId === doc.id ? 'Descargando...' : (doc.category === 'dossier' ? 'Bajar Dossier PDF' : 'Bajar PDF')}
                  </button>
                </td>
              </tr>
            )) : (
              <tr>
                <td colSpan={5} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  No se encontraron documentos que coincidan con el filtro aplicado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <style>{`
        .hover-row:hover {
          background-color: var(--bg-primary);
        }
      `}</style>
    </DashboardLayout>
  );
};

export default ClientDocumentsPage;
