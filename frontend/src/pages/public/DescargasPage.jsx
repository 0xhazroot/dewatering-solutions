import { useEffect, useState } from 'react';
import { Download, FileText, Search, ShieldCheck, BookOpen, FileArchive } from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../../services/api.js';

const CATALOGO_BASE = [
  { id: 'CAT-FILTRACION-2026', title: 'Catálogo Técnico — Filtros Prensa FPA-1500 / FPM-800', description: 'Especificaciones, curvas de capacidad y dimensiones de filtros prensa de origen italiano.', category: 'DATASHEET' },
  { id: 'CAT-ESPESADORES-2026', title: 'Catálogo Técnico — Espesadores High-Rate EAC-20', description: 'Diseño de feedwell, mecanismo de rastras y control de torque para relaves.', category: 'DATASHEET' },
  { id: 'ISO-9001-CERT', title: 'Certificado de Calidad ISO 9001:2015', description: 'Certificación del Sistema de Gestión de Calidad de Dewatering Solutions S.A.C.', category: 'CERTIFICATE' },
  { id: 'DOC-2026-052', title: 'Manual de Operación y Mantenimiento de Equipos', description: 'Guía de operación segura, lubricación y troubleshooting industrial.', category: 'MANUAL' }
];

const ICONS = { DATASHEET: FileText, CERTIFICATE: ShieldCheck, MANUAL: BookOpen, REPORT: FileArchive };
const LABELS = { DATASHEET: 'Ficha Técnica', CERTIFICATE: 'Certificado', MANUAL: 'Manual', REPORT: 'Reporte', OTHER: 'Documento' };

const DescargasPage = () => {
  const [docs, setDocs] = useState(CATALOGO_BASE);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [downloading, setDownloading] = useState(null);

  useEffect(() => {
    let active = true;
    api.get('/documents/public')
      .then(res => {
        if (!active) return;
        const remote = (res.data?.documents || []).map(d => ({ id: String(d.id), title: d.title, description: d.description, category: d.category || 'OTHER', file_url: d.file_url }));
        const remoteTitles = new Set(remote.map(r => r.title));
        setDocs([...remote, ...CATALOGO_BASE.filter(c => !remoteTitles.has(c.title))]);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const handleDownload = async (doc) => {
    setDownloading(doc.id);
    try {
      const res = await api.get(`/documents/${doc.id}/pdf`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: res.headers['content-type'] || 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      Swal.fire({ icon: 'error', title: 'No disponible', text: 'No se pudo descargar el documento en este momento.' });
    } finally {
      setDownloading(null);
    }
  };

  const filtered = docs.filter(d =>
    (filter === 'ALL' || d.category === filter) &&
    (d.title.toLowerCase().includes(search.toLowerCase()) || (d.description || '').toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div>
      <section style={{
        background: 'linear-gradient(rgba(10, 22, 40, 0.78), rgba(10, 22, 40, 0.9)), url("/images/espesador-roytec.webp")',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        color: 'white',
        padding: '5.5rem 5% 4.5rem',
        textAlign: 'center'
      }}>
        <Download size={44} style={{ marginBottom: '1rem', opacity: 0.95 }} />
        <h1 style={{ fontSize: 'clamp(2.2rem, 4vw, 3.3rem)', fontWeight: 800, marginBottom: '0.9rem', letterSpacing: '-0.8px' }}>Centro de Descargas</h1>
        <p style={{ fontSize: '1.15rem', color: '#cbd5e1', maxWidth: 700, margin: '0 auto', lineHeight: 1.6, fontWeight: 300 }}>
          Catálogos técnicos, fichas de equipos, manuales y certificaciones oficiales de Dewatering Solutions en formato PDF.
        </p>
      </section>

      <section style={{ padding: '3rem 5%', maxWidth: 1200, margin: '0 auto' }}>
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 260 }}>
            <Search size={18} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input className="input-control" style={{ paddingLeft: '2.5rem' }} placeholder="Buscar documento..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="input-control" style={{ width: 'auto', minWidth: 200 }} value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="ALL">Todas las categorías</option>
            <option value="DATASHEET">Fichas Técnicas</option>
            <option value="CERTIFICATE">Certificados</option>
            <option value="MANUAL">Manuales</option>
          </select>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
          {filtered.map(doc => {
            const Icon = ICONS[doc.category] || FileText;
            return (
              <div key={doc.id} className="card hover-float" style={{ padding: '1.5rem', display: 'flex', gap: '1rem' }}>
                <div style={{ width: 48, height: 48, borderRadius: 12, background: 'var(--accent-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Icon size={22} color="var(--accent-primary)" />
                </div>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--accent-primary)' }}>{LABELS[doc.category] || 'Documento'}</span>
                  <h3 style={{ fontSize: '0.98rem', margin: '0.3rem 0' }}>{doc.title}</h3>
                  <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', marginBottom: '1rem', flex: 1 }}>{doc.description}</p>
                  <button className="btn btn-primary" onClick={() => handleDownload(doc)} disabled={downloading === doc.id} style={{ alignSelf: 'flex-start' }}>
                    <Download size={15} /> {downloading === doc.id ? 'Descargando...' : 'Descargar PDF'}
                  </button>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && <p style={{ color: 'var(--text-secondary)' }}>No se encontraron documentos.</p>}
        </div>
      </section>
    </div>
  );
};

export default DescargasPage;
