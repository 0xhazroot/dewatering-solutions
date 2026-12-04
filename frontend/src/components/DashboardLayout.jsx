import { Fragment, useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ROLE_LABELS } from '../context/roleLabels.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  LayoutDashboard, ShieldAlert, Users, Package, Store, FileText,
  LogOut, Bell, Search, Kanban, Menu, X, Briefcase
} from 'lucide-react';
import DewateringChatbot from './DewateringChatbot.jsx';

const navItems = [
  { section: 'Principal', items: [
    { label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
  ]},
  { section: 'CRM / Comercial', items: [
    { label: 'Tablero de Prospectos', icon: Kanban, path: '/leads', roles: ['SUPER_ADMIN', 'OPERATOR'] },
    { label: 'Solicitudes Web', icon: Users, path: '/admin/requests', roles: ['SUPER_ADMIN', 'OPERATOR'] },
    { label: 'Gestión Cotizaciones', icon: FileText, path: '/admin/quotations', roles: ['SUPER_ADMIN', 'OPERATOR'] },
  ]},
  { section: 'Operaciones', items: [
    { label: 'Proyectos y Entregables', icon: Briefcase, path: '/admin/projects', roles: ['SUPER_ADMIN', 'OPERATOR'] },
    { label: 'Inventario', icon: Package, path: '/inventory', roles: ['SUPER_ADMIN', 'OPERATOR'] },
    { label: 'Sucursales', icon: Store, path: '/stores', roles: ['SUPER_ADMIN', 'OPERATOR'] },
  ]},
  { section: 'Área del Cliente', items: [
    { label: 'Mis Proyectos', icon: Store, path: '/client/projects', roles: ['CLIENT'] },
    { label: 'Mis Cotizaciones', icon: FileText, path: '/client/quotations', roles: ['CLIENT'] },
    { label: 'Mis Documentos', icon: Package, path: '/client/documents', roles: ['CLIENT'] },
  ]},
  { section: 'Configuración', items: [
    { label: 'Solicitudes de Acceso', icon: ShieldAlert, path: '/approvals', roles: ['SUPER_ADMIN'] },
    { label: 'Auditoría', icon: ShieldAlert, path: '/audit', roles: ['SUPER_ADMIN'] },
    { label: 'Roles y Usuarios', icon: Users, path: '/roles', roles: ['SUPER_ADMIN'] },
  ]},
];

const DashboardLayout = ({ children, title, subtitle }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, hasRole, primaryRole } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showQuickSearch, setShowQuickSearch] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    const mainContent = document.querySelector('.main-content');
    if (mainContent) {
      mainContent.scrollTop = 0;
    }
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const displayName = user?.nombre_completo || user?.full_name || user?.email || 'Usuario';
  const initials = displayName
    ? displayName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
    : 'U';

  const filteredNavItems = navItems.map(group => ({
    ...group,
    items: group.items.filter(item => !item.roles || hasRole(item.roles))
  })).filter(group => group.items.length > 0);

  const flatAccessibleItems = [
    ...filteredNavItems.flatMap(g => g.items.map(item => ({ ...item, section: g.section }))),
    { label: 'Mi Perfil', section: 'Configuración', path: '/profile', icon: Users }
  ];

  const matchingRoutes = flatAccessibleItems.filter(it =>
    it.label.toLowerCase().includes(quickQuery.toLowerCase()) ||
    it.section.toLowerCase().includes(quickQuery.toLowerCase())
  );

  const roleColors = {
    SUPER_ADMIN: { bg: 'rgba(239,68,68,0.1)', color: '#ef4444' },
    OPERATOR: { bg: 'rgba(37,99,235,0.1)', color: '#2563eb' },
    CLIENT: { bg: 'rgba(10,185,129,0.1)', color: '#10b981' },
  };
  const roleBadge = roleColors[primaryRole] || { bg: 'rgba(100,100,100,0.08)', color: 'var(--text-secondary)' };

  const handleNavigate = (path) => {
    setMobileMenuOpen(false);
    setShowQuickSearch(false);
    navigate(path);
  };

  return (
    <div className="layout">
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.55)', zIndex: 140 }}
        />
      )}

      <aside className={`sidebar ${mobileMenuOpen ? 'sidebar-mobile-open' : ''}`}>
        <div className="sidebar-brand" style={{ padding: '2rem 1rem', borderBottom: '1px solid var(--border-color)', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', overflow: 'visible' }}>
          <img
            className="logo-dynamic"
            src="/logodewatering.png"
            alt="Dewatering Solutions"
            onClick={() => handleNavigate('/')}
            style={{ width: '200px', height: 'auto', maxHeight: '110px', objectFit: 'contain', transform: 'scale(1.2)', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.1))', cursor: 'pointer', margin: '0 auto' }}
          />
          {mobileMenuOpen && (
            <button className="btn-ghost" onClick={() => setMobileMenuOpen(false)} style={{ position: 'absolute', top: 12, right: 12 }}>
              <X size={20} />
            </button>
          )}
        </div>
        <nav className="sidebar-nav">
          {filteredNavItems.map(group => (
            <Fragment key={group.section}>
              <span className="sidebar-section-label">{group.section}</span>
              {group.items.map(item => (
                <button
                  key={item.path}
                  className={`sidebar-link ${location.pathname === item.path ? 'active' : ''}`}
                  onClick={() => handleNavigate(item.path)}
                >
                  <item.icon size={18} /> {item.label}
                </button>
              ))}
            </Fragment>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div
            onClick={() => handleNavigate('/profile')}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.75rem',
              padding: '0.75rem 0.85rem', marginBottom: '0.5rem',
              borderRadius: 'var(--radius-md)', backgroundColor: 'var(--accent-light)',
              cursor: 'pointer', transition: 'all 0.2s'
            }}
          >
            <div style={{
              width: 34, height: 34, borderRadius: '50%',
              background: 'var(--accent-gradient)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'white', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0,
              boxShadow: '0 2px 8px rgba(54,124,252,0.25)'
            }}>{initials}</div>
            <div style={{ overflow: 'hidden', flex: 1 }}>
              <p style={{
                fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)',
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', margin: 0
              }}>{displayName}</p>
              <span style={{
                display: 'inline-flex', padding: '0.1rem 0.4rem', borderRadius: '100px',
                fontSize: '0.65rem', fontWeight: 600,
                backgroundColor: roleBadge.bg, color: roleBadge.color
              }}>{ROLE_LABELS[primaryRole] || 'Sin rol'}</span>
            </div>
          </div>
          <button className="sidebar-link" onClick={handleLogout} style={{ color: 'var(--danger)' }}>
            <LogOut size={18} /> Cerrar Sesión
          </button>
        </div>
      </aside>

      <main className="main-content">
        <div className="topbar">
          <div className="topbar-left" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              className="btn-ghost mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              title="Abrir menú"
              style={{ width: 38, height: 38 }}
            >
              <Menu size={20} />
            </button>
            <div>
              <h1>{title || 'Dashboard'}</h1>
              <p>{subtitle || new Date().toLocaleDateString('es-PE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
            </div>
          </div>
          <div className="topbar-right" style={{ position: 'relative' }}>
            <button
              className="btn-ghost"
              title="Búsqueda rápida de módulos"
              onClick={() => { setShowQuickSearch(!showQuickSearch); setShowNotifications(false); }}
              style={{ width: 38, height: 38 }}
            >
              <Search size={18} />
            </button>
            <button
              className="btn-ghost"
              title="Centro de notificaciones"
              onClick={() => { setShowNotifications(!showNotifications); setShowQuickSearch(false); }}
              style={{ width: 38, height: 38, position: 'relative' }}
            >
              <Bell size={18} />
              <span style={{ position: 'absolute', top: 5, right: 5, width: 8, height: 8, borderRadius: '50%', background: 'var(--accent-gradient)' }}></span>
            </button>

            {showNotifications && (
              <div className="card animate-fade-in" style={{ position: 'absolute', top: '48px', right: 0, width: 320, padding: '1rem', zIndex: 250, boxShadow: 'var(--shadow-lg)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <strong style={{ fontSize: '0.88rem' }}>Estado del Sistema</strong>
                  <button className="btn-ghost" onClick={() => setShowNotifications(false)} style={{ padding: '2px 6px' }}><X size={14} /></button>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <div style={{ padding: '0.6rem', borderRadius: 8, backgroundColor: 'var(--bg-secondary)' }}>
                    <strong>Certificación ISO 9001:2015</strong> activa en emisión documental y cotizaciones QR.
                  </div>
                  <div style={{ padding: '0.6rem', borderRadius: 8, backgroundColor: 'var(--bg-secondary)' }}>
                    <strong>Asistencia técnica</strong> disponible para consultas y revisión de archivos.
                  </div>
                </div>
              </div>
            )}

            <div
              onClick={() => handleNavigate('/profile')}
              title="Mi Perfil"
              style={{
                width: 38, height: 38, borderRadius: '12px',
                background: 'var(--accent-gradient)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'white', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(54,124,252,0.25)',
                transition: 'transform 0.2s'
              }}
              onMouseOver={(e) => { e.currentTarget.style.transform = 'scale(1.05)'; }}
              onMouseOut={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
            >{initials}</div>
          </div>
        </div>

        {showQuickSearch && (
          <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.45)', zIndex: 300, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: '10vh' }} onClick={() => setShowQuickSearch(false)}>
            <div className="card animate-fade-in" style={{ width: '100%', maxWidth: 480, padding: '1.25rem' }} onClick={e => e.stopPropagation()}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.9rem' }}>
                <Search size={18} color="var(--accent-primary)" />
                <input
                  autoFocus
                  className="input-control"
                  placeholder="Buscar prospectos, cotizaciones, proyectos o auditoría…"
                  value={quickQuery}
                  onChange={e => setQuickQuery(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', maxHeight: 260, overflowY: 'auto' }}>
                {matchingRoutes.map(item => (
                  <button
                    key={item.path}
                    className="sidebar-link"
                    onClick={() => handleNavigate(item.path)}
                    style={{ justifyContent: 'space-between' }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <item.icon size={16} /> {item.label}
                    </span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{item.section}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="page-content">{children}</div>
      </main>

      <DewateringChatbot key={user?.id} privateMode />
    </div>
  );
};

export default DashboardLayout;
