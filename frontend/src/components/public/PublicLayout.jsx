import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Phone, Mail, MapPin, Menu, X } from 'lucide-react';
import DewateringChatbot from '../DewateringChatbot.jsx';

import { useAuth } from '../../context/AuthContext.jsx';

const NAV_LINKS = [
  { path: '/', label: 'Inicio' },
  { path: '/nosotros', label: 'Nosotros' },
  { path: '/servicios', label: 'Servicios' },
  { path: '/productos', label: 'Equipos' },
  { path: '/capacitaciones', label: 'Capacitaciones' },
  { path: '/proyectos', label: 'Proyectos' },
  { path: '/descargas', label: 'Descargas' },
  { path: '/blog', label: 'Blog' },
  { path: '/contacto', label: 'Contacto' }
];

const PublicLayout = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isActive = (path) => location.pathname === path;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="public-layout" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-primary)' }}>
      {/* GLOBAL NAVBAR */}
      <nav style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '1rem 4%', backgroundColor: 'rgba(255,255,255,0.95)',
        borderBottom: '1px solid var(--border-color)', position: 'sticky', top: 0, zIndex: 100,
        backdropFilter: 'blur(12px)', flexWrap: 'wrap', gap: '1rem'
      }}>
        <Link to="/" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none', margin: '-10px 0' }}>
          <img className="logo-dynamic" src="/logodewatering.png" alt="Dewatering Solutions" style={{ height: '95px', width: 'auto', objectFit: 'contain', transform: 'scale(1.15)' }} />
        </Link>

        <button
          className="btn-ghost public-mobile-toggle"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Menú de navegación"
          style={{ display: 'none', width: 42, height: 42 }}
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>

        <div className={`public-nav-links ${mobileOpen ? 'open' : ''}`} style={{ display: 'flex', gap: '1.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {NAV_LINKS.map(link => (
            <Link
              key={link.path}
              to={link.path}
              onClick={() => setMobileOpen(false)}
              style={{
                textDecoration: 'none',
                color: isActive(link.path) ? 'var(--accent-primary)' : 'var(--text-secondary)',
                fontWeight: isActive(link.path) ? 700 : 500,
                fontSize: '0.95rem',
                transition: 'var(--transition)'
              }}
            >
              {link.label}
            </Link>
          ))}

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', borderLeft: '1px solid var(--border-color)', paddingLeft: '1.25rem' }}>
            <Link to={isAuthenticated ? "/dashboard" : "/login"} onClick={() => setMobileOpen(false)} className="btn btn-primary" style={{ padding: '0.58rem 1.3rem', fontSize: '0.92rem' }}>
              {isAuthenticated ? 'Ir a mi Panel' : 'Portal Corporativo'}
            </Link>
          </div>
        </div>
      </nav>

      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {children}
      </main>

      {/* GLOBAL FOOTER */}
      <footer style={{ backgroundColor: '#0f172a', color: '#f8fafc', padding: '4.5rem 5% 2rem', marginTop: 'auto' }}>
        <div style={{ maxWidth: '1300px', margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '2.5rem', marginBottom: '3.5rem' }}>
          <div>
            <h4 style={{ fontSize: '1.05rem', marginBottom: '1.3rem', color: '#ffffff', fontWeight: 600 }}>Nosotros</h4>
            <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <li><Link to="/nosotros" style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Historia (Fundada en 2017)</Link></li>
              <li><Link to="/nosotros" style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Misión y Visión</Link></li>
              <li><Link to="/descargas" style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Certificación ISO 9001:2015</Link></li>
            </ul>
          </div>

          <div>
            <h4 style={{ fontSize: '1.05rem', marginBottom: '1.3rem', color: '#ffffff', fontWeight: 600 }}>Servicios</h4>
            <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <li><Link to="/servicios" style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Ensayos Metalúrgicos</Link></li>
              <li><Link to="/servicios" style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Pilotaje Industrial en Planta</Link></li>
              <li><Link to="/servicios" style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Montaje y Overhaul</Link></li>
              <li><Link to="/capacitaciones" style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Capacitaciones In-House</Link></li>
            </ul>
          </div>

          <div>
            <h4 style={{ fontSize: '1.05rem', marginBottom: '1.3rem', color: '#ffffff', fontWeight: 600 }}>Equipos</h4>
            <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <li><Link to="/productos" style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Filtros Prensa (Italia)</Link></li>
              <li><Link to="/productos" style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Espesadores High-Rate</Link></li>
              <li><Link to="/productos" style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Decanters Centrífugos</Link></li>
              <li><Link to="/productos" style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Bombas Antiabrasivas</Link></li>
            </ul>
          </div>

          <div>
            <h4 style={{ fontSize: '1.05rem', marginBottom: '1.3rem', color: '#ffffff', fontWeight: 600 }}>Recursos</h4>
            <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <li><Link to="/proyectos" style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Casos de Éxito Mineros</Link></li>
              <li><Link to="/descargas" style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Centro de Descargas PDF</Link></li>
              <li><Link to="/blog" style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Artículos Técnicos</Link></li>
              <li><Link to="/contacto" style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Solicitar Cotización</Link></li>
            </ul>
          </div>

          <div>
            <h4 style={{ fontSize: '1.05rem', marginBottom: '1.3rem', color: '#ffffff', fontWeight: 600 }}>Contáctenos</h4>
            <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <li style={{ color: '#94a3b8', fontSize: '0.85rem', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                <MapPin size={16} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: '2px' }}/>
                <div>
                  Av. Circunvalación Club Golf Los Incas 208, Of. 602, Surco<br />
                  Planta Laboratorio: Lurigancho-Chosica, Lima<br />
                  <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}> Expansión:</span> Indupark Chilca (2,500 m²)
                </div>
              </li>
              <li style={{ color: '#94a3b8', fontSize: '0.85rem', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                <Phone size={16} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: '2px' }}/>
                <div>
                  <div>Atención Directa / WhatsApp:</div>
                  <a href="https://wa.me/51956710062" target="_blank" rel="noopener noreferrer" style={{ color: '#ffffff', fontWeight: 600 }}>+51 956 710 062</a>
                </div>
              </li>
              <li style={{ color: '#94a3b8', fontSize: '0.85rem', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                <Mail size={16} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: '2px' }}/>
                <div style={{ wordBreak: 'break-all' }}>
                  jose.chunga@dewatering.pe<br/>
                  alfonso.galvan@dewatering.pe
                </div>
              </li>
            </ul>
          </div>
        </div>

        <div style={{
          borderTop: '1px solid rgba(255,255,255,0.1)',
          paddingTop: '1.8rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1.5rem',
          maxWidth: '1300px',
          margin: '0 auto'
        }}>
          <div style={{ color: '#64748b', fontSize: '0.85rem' }}>
            &copy; {new Date().getFullYear()} Dewatering Solutions S.A.C. Todos los derechos reservados.
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <a
              href="https://www.linkedin.com/company/dewatering-solutions-peru/?originalSubdomain=pe"
              target="_blank"
              rel="noopener noreferrer"
              title="LinkedIn Oficial Dewatering Solutions"
              style={{
                width: 38, height: 38, borderRadius: '50%',
                backgroundColor: 'var(--accent-primary)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'white'
              }}
            >
              <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg>
            </a>
            <a
              href="https://wa.me/51956710062"
              target="_blank"
              rel="noopener noreferrer"
              title="WhatsApp Corporativo"
              style={{
                width: 38, height: 38, borderRadius: '50%',
                backgroundColor: '#25D366',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'white', fontWeight: 700, fontSize: '0.8rem'
              }}
            >
              WA
            </a>
          </div>
        </div>
      </footer>

      <style>{`
        @media (max-width: 1080px) {
          .public-mobile-toggle { display: inline-flex !important; }
          .public-nav-links {
            display: none !important;
            width: 100%;
            flex-direction: column;
            align-items: flex-start !important;
            padding: 1rem 0;
            border-top: 1px solid var(--border-color);
          }
          .public-nav-links.open { display: flex !important; }
        }
      `}</style>

      <DewateringChatbot />
    </div>
  );
};

export default PublicLayout;
