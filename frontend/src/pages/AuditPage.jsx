import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout.jsx';
import { Search, Filter, Download, ShieldAlert } from 'lucide-react';
import api from '../services/api.js';

const badgeMap = {
  CHANGE_PASSWORD: { label: 'Cambio de contraseña' },
  RECOVERY_REQUEST: { label: 'Solicitud de recuperación' },
  RESET_PASSWORD_MFA: { label: 'Restablecimiento de contraseña' },
  UPDATE_PROFILE: { label: 'Actualización de perfil' },
  MFA_ENABLED: { label: 'Verificación en dos pasos activada' },
  MFA_DISABLED: { label: 'Verificación en dos pasos desactivada' },
  DOWNLOAD: { bg: 'rgba(37,99,235,0.1)', color: '#2563eb', label: 'Descarga de documento' },
  CREATE: { bg: 'rgba(16,185,129,0.1)', color: '#10b981', label: 'Creación' },
  UPLOAD: { bg: 'rgba(16,185,129,0.1)', color: '#10b981', label: 'Carga de Archivo' },
  UPDATE: { bg: 'rgba(37,99,235,0.1)', color: '#2563eb', label: 'Actualización' },
  UPDATE_STATUS: { bg: 'rgba(6,182,212,0.1)', color: '#06b6d4', label: 'Cambio de Estado' },
  DELETE: { bg: 'rgba(239,68,68,0.1)', color: '#ef4444', label: 'Eliminación' },
  LOGIN: { bg: 'rgba(139,92,246,0.1)', color: '#8b5cf6', label: 'Inicio de Sesión' },
  LOGIN_MFA: { bg: 'rgba(139,92,246,0.1)', color: '#8b5cf6', label: 'Acceso con MFA' },
  REGISTER: { bg: 'rgba(245,158,11,0.1)', color: '#f59e0b', label: 'Solicitud de Registro' }
};

const ENTITY_OPTIONS = [
  { value: 'USER', label: 'Usuarios y Accesos' },
  { value: 'LEAD', label: 'Prospectos' },
  { value: 'QUOTATION', label: 'Cotizaciones' },
  { value: 'PROJECT', label: 'Proyectos' },
  { value: 'DOCUMENT', label: 'Documentos Técnicos' },
  { value: 'PRODUCT', label: 'Inventario Equipos' },
  { value: 'STORE', label: 'Sucursales' }
];

const ENTITY_LABELS = Object.fromEntries(ENTITY_OPTIONS.map(o => [o.value, o.label]));

const AuditPage = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterEntity, setFilterEntity] = useState('');
  const [filterAction, setFilterAction] = useState('');
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (filterEntity) params.set('entity', filterEntity);
    if (filterAction) params.set('action', filterAction);
    params.set('limit', '100');

    Promise.all([
      api.get(`/audit?${params.toString()}`),
      api.get('/audit/stats')
    ])
      .then(([logsRes, statsRes]) => {
        if (!active) return;
        setLogs(logsRes.data?.logs || logsRes.data || []);
        setStats(statsRes.data?.stats || statsRes.data || null);
      })
      .catch(() => { if (active) setLogs([]); })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [filterEntity, filterAction]);

  const filtered = logs.filter(l => JSON.stringify(l).toLowerCase().includes(search.toLowerCase()));

  const exportCsv = () => {
    const header = ['ID', 'Accion', 'Entidad', 'ID_Entidad', 'Usuario', 'IP', 'Fecha'];
    const rows = filtered.map(l => [
      l.id,
      l.action,
      l.entity,
      l.entity_id || '',
      l.user_email || l.user_id || 'Sistema',
      l.ip_address || '',
      l.created_at ? new Date(l.created_at).toISOString() : ''
    ]);
    const csv = [header, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `auditoria_dewatering_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout title="Registro de Auditoría" subtitle="Historial de operaciones, accesos y trazabilidad del sistema (ISO 9001)">
      {stats && (
        <div className="grid-4" style={{ marginBottom: '1.5rem', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
          <div className="card" style={{ padding: '1.25rem 1.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: 40, height: 40, borderRadius: '10px', backgroundColor: 'rgba(37,99,235,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ShieldAlert size={20} color="#2563eb"/>
            </div>
            <div>
              <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>Total Registros</p>
              <h4 style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--text-primary)' }}>{Number(stats.total || 0).toLocaleString()}</h4>
            </div>
          </div>
          <div className="card" style={{ padding: '1.25rem 1.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: 40, height: 40, borderRadius: '10px', backgroundColor: 'rgba(16,185,129,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ShieldAlert size={20} color="#10b981"/>
            </div>
            <div>
              <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>Últimas 24h</p>
              <h4 style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--text-primary)' }}>{stats.last24h || 0}</h4>
            </div>
          </div>
          {stats.byAction?.slice(0, 2).map((a, i) => {
            const actionKey = (a.action || '').toUpperCase();
            const badge = badgeMap[actionKey] || { bg: 'rgba(100,100,100,0.08)', color: '#64748b', label: actionKey };
            return (
              <div key={i} className="card" style={{ padding: '1.25rem 1.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: 40, height: 40, borderRadius: '10px', backgroundColor: badge.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <ShieldAlert size={20} color={badge.color}/>
                </div>
                <div>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 600 }}>{badge.label}</p>
                  <h4 style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--text-primary)' }}>{a.count}</h4>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '0.75rem', flex: 1, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 240, maxWidth: 340 }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }}/>
            <input className="input-control" placeholder="Buscar por correo, IP o detalle..." value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: '2.2rem' }}/>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Filter size={15} color="var(--text-secondary)"/>
            <select className="input-control" value={filterEntity} onChange={e => { setLoading(true); setFilterEntity(e.target.value); }} style={{ width: 'auto', minWidth: 185 }}>
              <option value="">Todas las entidades</option>
              {ENTITY_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
            <select className="input-control" value={filterAction} onChange={e => { setLoading(true); setFilterAction(e.target.value); }} style={{ width: 'auto', minWidth: 170 }}>
              <option value="">Todas las acciones</option>
              {['LOGIN', 'CREATE', 'UPLOAD', 'UPDATE', 'UPDATE_STATUS', 'DELETE', 'REGISTER', 'CHANGE_PASSWORD'].map(a => (
                <option key={a} value={a}>{badgeMap[a].label}</option>
              ))}
            </select>
          </div>
        </div>
        <button className="btn-outline" onClick={exportCsv}>
          <Download size={15} /> Exportar CSV
        </button>
      </div>

      <div className="card">
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                {['Acción', 'Módulo', 'ID Registro', 'Responsable', 'Detalle del Cambio', 'Fecha'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '0.75rem 1.25rem', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Cargando bitácora...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Sin registros para el criterio seleccionado.</td></tr>
              ) : filtered.map((l, i) => {
                const actionKey = (l.action || '').toUpperCase();
                const b = badgeMap[actionKey] || { bg: 'rgba(100,100,100,0.1)', color: '#64748b', label: actionKey };
                const formatJson = (data) => {
                  if (!data) return '—';
                  if (typeof data !== 'object') return String(data);
                  return Object.entries(data).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' | ');
                };
                const newDataStr = formatJson(l.new_data || l.old_data);
                const entityId = String(l.entity_id || '');
                const entityUpper = String(l.entity || '').toUpperCase();

                return (
                  <tr key={l.id || i} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '0.85rem 1.25rem' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '0.2rem 0.55rem', borderRadius: 100, fontSize: '0.72rem', fontWeight: 600, backgroundColor: b.bg, color: b.color }}>
                        <span style={{ width: 5, height: 5, borderRadius: '50%', backgroundColor: b.color }}></span>{b.label}
                      </span>
                    </td>
                    <td style={{ padding: '0.85rem 1.25rem', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {ENTITY_LABELS[entityUpper] || entityUpper || '—'}
                    </td>
                    <td style={{ padding: '0.85rem 1.25rem', fontSize: '0.82rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                      {entityId ? `#${entityId.slice(0, 10)}` : '—'}
                    </td>
                    <td style={{ padding: '0.85rem 1.25rem', fontSize: '0.85rem', color: 'var(--text-primary)', fontWeight: 500 }}>
                      {l.user_email || l.user_name || 'Sistema / Público'}
                    </td>
                    <td style={{ padding: '0.85rem 1.25rem', fontSize: '0.8rem', color: 'var(--text-secondary)', maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={newDataStr}>
                      {newDataStr}
                    </td>
                    <td style={{ padding: '0.85rem 1.25rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      {l.created_at ? new Date(l.created_at).toLocaleString('es-PE') : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
        <span>Mostrando {filtered.length} de {logs.length} registros</span>
        <span style={{ opacity: 0.7 }}>Registro oficial de trazabilidad — Sistema de Gestión ISO 9001:2015</span>
      </div>
    </DashboardLayout>
  );
};

export default AuditPage;
