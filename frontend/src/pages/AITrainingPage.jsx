import { useState, useEffect, useRef, useCallback } from 'react';
import { BrainCircuit, Database, FileText, Trash2, CheckCircle, AlertTriangle, FileUp, FileImage, ChevronDown, ChevronRight } from 'lucide-react';
import api from '../services/api.js';
import DashboardLayout from '../components/DashboardLayout.jsx';
import Swal from 'sweetalert2';

const AITrainingPage = () => {
  const [sourceName, setSourceName] = useState('');
  const [textContent, setTextContent] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [activeTab, setActiveTab] = useState('text');
  const [isTraining, setIsTraining] = useState(false);
  const [status, setStatus] = useState(null);
  const fileInputRef = useRef(null);

  const [trainedDocs, setTrainedDocs] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [isJobsVisible, setIsJobsVisible] = useState(true);

  const fetchTrainedDocs = useCallback(async () => {
    try {
      const response = await api.get('/ai/trained-docs');
      setTrainedDocs(response.data || []);
    } catch (err) {
      console.error('Error fetching docs', err);
    }
  }, []);

  const fetchJobs = useCallback(async () => {
    try {
      const response = await api.get('/ai/jobs');
      setJobs(response.data || []);
    } catch (err) {
      console.error('Error fetching jobs', err);
    }
  }, []);

  useEffect(() => {
    const initialTimer = setTimeout(() => {
      fetchTrainedDocs();
      fetchJobs();
    }, 0);

    const intervalId = setInterval(() => {
      fetchJobs();
      fetchTrainedDocs();
    }, 5000);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(intervalId);
    };
  }, [fetchTrainedDocs, fetchJobs]);

  const handleTrainText = async (e) => {
    e.preventDefault();
    if (!sourceName.trim() || !textContent.trim()) return;

    setIsTraining(true);
    setStatus(null);

    try {
      const response = await api.post('/ai/train', {
        sourceName,
        textContent
      });
      setSourceName('');
      setTextContent('');
      setStatus({ type: 'success', message: `¡Conocimiento inyectado exitosamente! (${response.data.chunksProcessed} fragmentos vectorizados)` });
      await fetchTrainedDocs();
    } catch (err) {
      setStatus({ type: 'error', message: err.response?.data?.error || 'Error al entrenar la IA' });
    } finally {
      setIsTraining(false);
      setTimeout(() => setStatus(null), 6000);
    }
  };

  const handleTrainFile = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;

    setIsTraining(true);
    setStatus(null);

    const formData = new FormData();
    formData.append('file', selectedFile);
    if (sourceName.trim()) {
      formData.append('sourceName', sourceName);
    }

    try {
      const response = await api.post('/ai/train-file', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setSelectedFile(null);
      setSourceName('');
      if (fileInputRef.current) fileInputRef.current.value = '';

      setStatus({ type: 'success', message: response.data.message });
      await fetchJobs();
    } catch (err) {
      setStatus({ type: 'error', message: err.response?.data?.error || 'Error al subir el archivo' });
    } finally {
      setIsTraining(false);
      setTimeout(() => setStatus(null), 6000);
    }
  };

  const handleDropFile = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) {
      setSelectedFile(dropped);
    }
  };

  const handleDeleteDoc = async (id) => {
    const result = await Swal.fire({
      title: '¿Estás seguro?',
      text: 'Eliminarás este conocimiento permanentemente de la memoria vectorial y del almacenamiento.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#94a3b8',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    });

    if (!result.isConfirmed) return;

    try {
      await api.delete(`/ai/trained-docs/${id}`);
      await fetchTrainedDocs();
      Swal.fire({
        title: 'Eliminado',
        text: 'El documento fue retirado de la base vectorial.',
        icon: 'success',
        confirmButtonColor: '#2563eb'
      });
    } catch (err) {
      console.error('Error al eliminar el documento', err);
      Swal.fire({ title: 'Error', text: 'No se pudo eliminar el documento.', icon: 'error' });
    }
  };

  const handleDeleteJob = async (id) => {
    try {
      await api.delete(`/ai/jobs/${id}`);
      await fetchJobs();
    } catch (err) {
      console.error('Error al eliminar el job', err);
      Swal.fire({ title: 'Error', text: 'No se pudo limpiar el proceso.', icon: 'error' });
    }
  };

  return (
    <DashboardLayout
      title="Centro de Entrenamiento IA"
      subtitle="Ingestión RAG Multimodal (pgvector 768d) y respaldo en AWS S3"
    >
      <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '2rem', alignItems: 'start' }}>
          <div className="card" style={{ padding: '2rem', gridColumn: 'span 2' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
              <div style={{ width: 48, height: 48, borderRadius: '12px', background: 'var(--accent-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', boxShadow: '0 4px 12px rgba(54,124,252,0.3)', flexShrink: 0 }}>
                <BrainCircuit size={24} />
              </div>
              <div>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>Inyectar Conocimiento Técnico</h2>
                <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  Vectoriza manuales PDF, documentos Word, planos/imágenes OCR o protocolos de planta.
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
              <button
                type="button"
                onClick={() => setActiveTab('text')}
                style={{ padding: '0.5rem 1rem', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600, color: activeTab === 'text' ? 'var(--accent-primary)' : 'var(--text-secondary)', borderBottom: activeTab === 'text' ? '2px solid var(--accent-primary)' : 'none' }}
              >
                <FileText size={16} style={{ display: 'inline', marginRight: '5px', verticalAlign: 'text-bottom' }}/> Texto Libre
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('file')}
                style={{ padding: '0.5rem 1rem', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600, color: activeTab === 'file' ? 'var(--accent-primary)' : 'var(--text-secondary)', borderBottom: activeTab === 'file' ? '2px solid var(--accent-primary)' : 'none' }}
              >
                <FileUp size={16} style={{ display: 'inline', marginRight: '5px', verticalAlign: 'text-bottom' }}/> Subir Archivo (AWS S3 + OCR)
              </button>
            </div>

            {status && (
              <div style={{
                padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '10px',
                backgroundColor: status.type === 'success' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                color: status.type === 'success' ? '#10b981' : '#ef4444', border: `1px solid ${status.type === 'success' ? '#10b981' : '#ef4444'}`
              }}>
                {status.type === 'success' ? <CheckCircle size={20} /> : <AlertTriangle size={20} />}
                <span style={{ fontWeight: 600 }}>{status.message}</span>
              </div>
            )}

            {activeTab === 'text' ? (
              <form onSubmit={handleTrainText} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.75rem', fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>Título del Protocolo o Manual</label>
                  <input
                    type="text"
                    value={sourceName}
                    onChange={e => setSourceName(e.target.value)}
                    placeholder="Ej. Norma Operativa Filtro Prensa Cerro Verde 2026"
                    className="input-field"
                    required
                  />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.75rem', fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>Contenido Técnico (Texto Plano)</label>
                  <textarea
                    value={textContent}
                    onChange={e => setTextContent(e.target.value)}
                    placeholder="Pega aquí especificaciones metalúrgicas, presiones de trabajo, políticas QA/QC..."
                    className="input-field"
                    style={{ minHeight: '220px', resize: 'vertical' }}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={isTraining || !sourceName || !textContent} style={{ width: '100%', padding: '1rem', display: 'flex', justifyContent: 'center', gap: '10px' }}>
                  {isTraining ? <><BrainCircuit size={20} className="animate-spin" /> Vectorizando...</> : <><Database size={20} /> Entrenar Modelo IA</>}
                </button>
              </form>
            ) : (
              <form onSubmit={handleTrainFile} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.75rem', fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>Título (Opcional)</label>
                  <input
                    type="text"
                    value={sourceName}
                    onChange={e => setSourceName(e.target.value)}
                    placeholder="Ej. Manual Bombas Centrífugas BA-200"
                    className="input-field"
                  />
                </div>

                <div
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDropFile}
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    border: '2px dashed var(--accent-primary)',
                    borderRadius: '16px',
                    padding: '3rem 2rem',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isDragging ? 'rgba(37, 99, 235, 0.14)' : 'var(--accent-light)',
                    cursor: 'pointer',
                    textAlign: 'center',
                    transition: 'all 0.25s ease'
                  }}
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    style={{ display: 'none' }}
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                    onChange={e => setSelectedFile(e.target.files?.[0] || null)}
                  />
                  <div style={{ width: 68, height: 68, borderRadius: '50%', backgroundColor: '#ffffff', boxShadow: 'var(--shadow-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
                    <FileImage size={34} color="var(--accent-primary)" />
                  </div>
                  <h4 style={{ margin: '0 0 0.4rem 0', color: 'var(--accent-secondary)', fontSize: '1.05rem' }}>
                    {selectedFile ? selectedFile.name : 'Haz clic o arrastra tu archivo aquí'}
                  </h4>
                  <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    {selectedFile ? `(${(selectedFile.size / 1024 / 1024).toFixed(2)} MB listo para respaldo S3)` : 'Soporta PDF, Word (.doc/.docx), JPG, PNG y WEBP (máx. 20 MB)'}
                  </p>
                </div>

                <button type="submit" className="btn btn-primary" disabled={isTraining || !selectedFile} style={{ width: '100%', padding: '1rem', display: 'flex', justifyContent: 'center', gap: '10px' }}>
                  {isTraining ? <><BrainCircuit size={20} className="animate-spin" /> Respaldando en AWS S3...</> : <><Database size={20} /> Subir a S3 y Entrenar IA (Segundo Plano)</>}
                </button>
              </form>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {jobs.length > 0 && (
              <div className="card" style={{ padding: '1.5rem', border: '2px solid var(--accent-light)' }}>
                <div
                  onClick={() => setIsJobsVisible(!isJobsVisible)}
                  style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: isJobsVisible ? '1px solid var(--border-color)' : 'none', paddingBottom: isJobsVisible ? '0.5rem' : '0' }}
                >
                  <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <BrainCircuit size={18} color="var(--accent-primary)" /> Cola de Trabajos ({jobs.length})
                  </h3>
                  {isJobsVisible ? <ChevronDown size={20} color="var(--text-secondary)"/> : <ChevronRight size={20} color="var(--text-secondary)"/>}
                </div>
                {isJobsVisible && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
                    {jobs.map(job => (
                      <div key={job.id} style={{ display: 'flex', flexDirection: 'column', gap: '5px', padding: '10px', backgroundColor: 'var(--bg-primary)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: '68%' }}>
                            {job.file_name}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{
                              fontSize: '0.7rem', fontWeight: 700, padding: '2px 6px', borderRadius: '4px',
                              backgroundColor: job.status === 'COMPLETED' ? 'rgba(16,185,129,0.1)' : job.status === 'FAILED' ? 'rgba(239,68,68,0.1)' : 'rgba(54,124,252,0.1)',
                              color: job.status === 'COMPLETED' ? '#10b981' : job.status === 'FAILED' ? '#ef4444' : 'var(--accent-primary)'
                            }}>
                              {job.status}
                            </span>
                            <button
                              onClick={() => handleDeleteJob(job.id)}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', padding: '2px' }}
                              title="Limpiar de la cola"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                        {job.status !== 'COMPLETED' && job.status !== 'FAILED' && (
                          <div style={{ width: '100%', height: '6px', backgroundColor: 'var(--border-color)', borderRadius: '3px', overflow: 'hidden' }}>
                            <div style={{ width: `${job.progress}%`, height: '100%', backgroundColor: 'var(--accent-primary)', transition: 'width 0.5s' }} />
                          </div>
                        )}
                        {job.error_message && (
                          <span style={{ fontSize: '0.75rem', color: 'var(--danger)' }}>
                            {job.error_message}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="card" style={{ padding: '1.5rem' }}>
              <h3 style={{ fontSize: '1.05rem', marginBottom: '1rem', color: 'var(--text-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
                Conocimiento Actual ({trainedDocs.length})
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {trainedDocs.map(doc => (
                  <div key={doc.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '10px', backgroundColor: 'var(--bg-primary)', borderRadius: '8px', border: '1px solid var(--border-color)', position: 'relative' }}>
                    <FileText size={18} color="var(--accent-primary)" style={{ marginTop: '2px', flexShrink: 0 }} />
                    <div style={{ flex: 1, overflow: 'hidden', paddingRight: '22px' }}>
                      <p style={{ margin: '0 0 4px 0', fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                        {doc.name}
                      </p>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                        <span>~{doc.tokens} tokens</span>
                        <span>{doc.date}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeleteDoc(doc.id)}
                      style={{ position: 'absolute', right: '8px', top: '8px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger)', padding: '4px' }}
                      title="Eliminar conocimiento"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
                {trainedDocs.length === 0 && (
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'center', margin: '1rem 0' }}>
                    No hay documentos adicionales entrenados aún.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AITrainingPage;
