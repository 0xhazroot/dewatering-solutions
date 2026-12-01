import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ShieldCheck, Mail, Send, CheckCircle2,
  Factory, Filter, Layers, Waves, Droplets, Target, Award
} from 'lucide-react';
import api from '../services/api.js';
import HeroBackground from '../components/HeroBackground.jsx';

function resolveHomeProductImg(product) {
  if (Array.isArray(product.image_urls) && product.image_urls.length > 0) return product.image_urls[0];
  const cat = (product.category || '').toLowerCase();
  if (cat.includes('filtro')) return '/images/filtro-prensa.webp';
  if (cat.includes('espesador')) return '/images/espesador-roytec.webp';
  if (cat.includes('bomba')) return '/images/bomba-pemo.webp';
  return '/images/centrifuga.webp';
}

const HomePage = () => {
  const [services, setServices] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [formData, setFormData] = useState({
    contact_name: '', contact_email: '', company_name: '', service_interest: '', message: ''
  });
  const [formStatus, setFormStatus] = useState({ status: 'idle', message: '' });

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/services'), api.get('/products')])
      .then(([servicesRes, productsRes]) => {
        if (!active) return;
        setServices((servicesRes.data?.services || []).slice(0, 6));
        setProducts((productsRes.data?.products || []).slice(0, 4));
      })
      .catch(err => console.error('Error fetching home data:', err))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const handleInputChange = (e) => setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormStatus({ status: 'loading', message: 'Enviando solicitud...' });
    try {
      await api.post('/leads/public', formData);
      setFormStatus({ status: 'success', message: '¡Gracias! Nuestro equipo de ingeniería se pondrá en contacto pronto.' });
      setFormData({ contact_name: '', contact_email: '', company_name: '', service_interest: '', message: '' });
    } catch {
      setFormStatus({ status: 'error', message: 'Hubo un error al enviar su solicitud. Intente nuevamente.' });
    }
  };

  return (
    <div className="home-page">
      {/* 1. SECTION: HERO */}
      <section style={{
        padding: '7.5rem 5%', display: 'flex', flexDirection: 'column',
        alignItems: 'center', textAlign: 'center', minHeight: '84vh', justifyContent: 'center',
        position: 'relative', overflow: 'hidden'
      }}>
        <HeroBackground />
        <div style={{ position: 'relative', zIndex: 1, maxWidth: '900px' }} className="animate-fade-in">
          <div className="glass-panel" style={{ display: 'inline-flex', alignItems: 'center', gap: '12px', padding: '0.5rem 1.25rem', borderRadius: '99px', color: '#ffffff', fontWeight: 600, fontSize: '0.9rem', marginBottom: '2rem' }}>
            <Award size={18} color="#3b82f6" /> Certificación Internacional ISO 9001:2015
          </div>
          <h1 style={{ fontSize: 'clamp(2.6rem, 5vw, 4.4rem)', fontWeight: 800, color: '#ffffff', lineHeight: 1.1, marginBottom: '1.5rem', letterSpacing: '-1px' }}>
            Alta Ingeniería para la <span style={{ color: '#3b82f6' }}>Industria Minera</span>
          </h1>
          <p style={{ fontSize: '1.2rem', color: '#cbd5e1', marginBottom: '3rem', lineHeight: 1.6, maxWidth: '800px', margin: '0 auto 3rem' }}>
            Diseño, ensayos metalúrgicos, pilotaje in-situ y suministro de tecnologías avanzadas para separación sólido-líquido y deshidratación de relaves.
          </p>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <a href="#contacto" className="btn btn-primary" style={{ padding: '1rem 2.4rem', fontSize: '1.05rem' }}>Solicitar Cotización <Send size={18} /></a>
            <a href="https://wa.me/51956710062" target="_blank" rel="noreferrer" className="btn btn-ghost" style={{ padding: '1rem 2.4rem', fontSize: '1.05rem', backgroundColor: 'rgba(255,255,255,0.1)', color: 'white', borderColor: 'rgba(255,255,255,0.2)' }}>WhatsApp Directo</a>
          </div>
        </div>
      </section>

      {/* 2. SECTION: INDICADORES CORPORATIVOS */}
      <section style={{ padding: '4rem 5%', backgroundColor: 'var(--bg-secondary)', borderTop: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)', backgroundImage: 'radial-gradient(var(--accent-light) 1px, transparent 1px)', backgroundSize: '20px 20px' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', flexWrap: 'wrap', gap: '2rem', justifyContent: 'space-between' }}>
          {[
            { value: 'Desde 2017', label: 'Ingeniería Especializada' },
            { value: 'ISO 9001', label: 'Certificación Calidad' },
            { value: '+150', label: 'Proyectos Ejecutados' },
            { value: '24/7', label: 'Soporte en Planta' }
          ].map((stat) => (
            <div key={stat.label} style={{ textAlign: 'center', flex: '1 1 200px' }}>
              <h3 style={{ fontSize: '2.3rem', fontWeight: 800, color: 'var(--accent-primary)', marginBottom: '0.5rem' }}>{stat.value}</h3>
              <p style={{ color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.92rem', textTransform: 'uppercase', letterSpacing: '1px' }}>{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. SECTION: QUIÉNES SOMOS */}
      <section style={{ padding: '6rem 5%', backgroundColor: 'var(--bg-primary)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', gap: '4rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 500px' }}>
            <span style={{ color: 'var(--accent-primary)', fontWeight: 700, letterSpacing: '2px', textTransform: 'uppercase', fontSize: '0.85rem' }}>Conózcanos</span>
            <h2 style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '1.5rem', marginTop: '0.5rem' }}>Especialistas en Separación Sólido-Líquido</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '1.05rem', lineHeight: 1.7, marginBottom: '1.5rem' }}>
              Fundada en Lima en agosto de 2017, Dewatering Solutions optimiza los circuitos de espesamiento, filtración y manejo de relaves en las principales unidades mineras del Perú e Iberoamérica.
            </p>
            <ul style={{ listStyle: 'none', padding: 0, marginBottom: '2rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <li style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-primary)', fontWeight: 500 }}><CheckCircle2 size={18} color="var(--success)"/> Laboratorio metalúrgico y unidades piloto móviles</li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-primary)', fontWeight: 500 }}><CheckCircle2 size={18} color="var(--success)"/> Representación oficial de maquinaria de Italia y Sudáfrica</li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-primary)', fontWeight: 500 }}><CheckCircle2 size={18} color="var(--success)"/> Dossieres de Calidad ISO 9001 y soporte post-venta</li>
            </ul>
            <Link to="/nosotros" className="btn btn-primary">Descubra Nuestra Historia <ArrowRight size={16}/></Link>
          </div>
          <div style={{ flex: '1 1 400px', height: '400px', borderRadius: 'var(--radius-xl)', position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shadow-md)' }}>
            <img src="/images/equipo-dewatering.webp" alt="Equipo Dewatering Solutions" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <div style={{ position: 'absolute', bottom: 0, width: '100%', padding: '2rem', background: 'linear-gradient(to top, rgba(15,23,42,0.9), transparent)' }}>
              <p style={{ color: 'white', fontWeight: 600, fontSize: '1.1rem' }}>"Ingeniería confiable para operaciones mineras sostenibles."</p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. SECTION: SERVICIOS DESTACADOS */}
      <section id="servicios" style={{ padding: '6rem 5%', backgroundColor: 'var(--bg-secondary)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '4rem' }}>
            <span style={{ color: 'var(--accent-primary)', fontWeight: 700, letterSpacing: '2px', textTransform: 'uppercase', fontSize: '0.85rem' }}>Especialidades</span>
            <h2 style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0.5rem 0 1rem' }}>Nuestros Servicios</h2>
            <p style={{ color: 'var(--text-secondary)', maxWidth: '600px', margin: '0 auto' }}>Cubrimos desde la caracterización de pulpas en laboratorio hasta la puesta en marcha industrial.</p>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem' }}>Cargando servicios...</div>
          ) : (
            <div className="grid-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
              {services.map(service => {
                const catName = (service.category_name || '').toLowerCase();
                return (
                  <Link to="/servicios" key={service.id} className="card hover-float" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', cursor: 'pointer' }}>
                    <div style={{ width: 48, height: 48, borderRadius: '12px', background: 'var(--accent-light)', color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.5rem' }}>
                      {catName.includes('filtrac') ? <Filter size={24} /> :
                       catName.includes('espesam') ? <Layers size={24} /> :
                       catName.includes('flotac') ? <Waves size={24} /> : <Droplets size={24} />}
                    </div>
                    <h3 style={{ fontSize: '1.2rem', marginBottom: '0.75rem', fontWeight: 600, color: 'var(--text-primary)' }}>{service.name}</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.5, marginBottom: '1.5rem', flex: 1 }}>{service.short_description}</p>
                    <span style={{ color: 'var(--accent-primary)', fontWeight: 600, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '4px' }}>Ver detalles <ArrowRight size={14} /></span>
                  </Link>
                );
              })}
            </div>
          )}
          <div style={{ textAlign: 'center', marginTop: '3rem' }}>
            <Link to="/servicios" className="btn btn-ghost" style={{ padding: '0.7rem 1.5rem' }}>Ver Todos los Servicios</Link>
          </div>
        </div>
      </section>

      {/* 5. SECTION: PRODUCTOS Y EQUIPOS */}
      <section id="equipos" style={{ padding: '6rem 5%', backgroundColor: 'var(--bg-primary)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '4rem', flexWrap: 'wrap', gap: '2rem' }}>
            <div>
              <span style={{ color: 'var(--accent-primary)', fontWeight: 700, letterSpacing: '2px', textTransform: 'uppercase', fontSize: '0.85rem' }}>Suministro</span>
              <h2 style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0.5rem 0 1rem' }}>Catálogo de Equipos</h2>
              <p style={{ color: 'var(--text-secondary)' }}>Maquinaria industrial de alto desempeño importada de Italia y Sudáfrica.</p>
            </div>
            <Link to="/productos" className="btn btn-primary">Catálogo Completo <ArrowRight size={16}/></Link>
          </div>

          {!loading && (
            <div className="grid-2">
              {products.map(product => (
                <div key={product.id} className="card hover-float" style={{ display: 'flex', padding: '1.5rem', gap: '1.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ width: '120px', height: '120px', background: 'var(--bg-primary)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid var(--border-color)', overflow: 'hidden' }}>
                    <img
                      src={resolveHomeProductImg(product)}
                      alt={product.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <Factory size={48} color="var(--text-secondary)" opacity={0.3} style={{ display: 'none' }} />
                  </div>
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <span className="badge badge-success" style={{ marginBottom: '0.5rem' }}>{product.category}</span>
                    <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem', color: 'var(--text-primary)' }}>{product.name}</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '0.85rem' }}>{product.short_description}</p>
                    <div style={{ display: 'flex', gap: '1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><ShieldCheck size={14} /> Origen: {product.origin}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. SECTION: EXPERIENCIA Y PROYECTOS */}
      <section style={{ padding: '6rem 5%', backgroundColor: '#0f172a', color: 'white' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', textAlign: 'center' }}>
          <h2 style={{ fontSize: '2.5rem', fontWeight: 800, color: 'white', marginBottom: '1rem' }}>Experiencia Comprobada</h2>
          <p style={{ color: '#94a3b8', maxWidth: '600px', margin: '0 auto 3rem', fontSize: '1.1rem' }}>Conozca cómo hemos resuelto desafíos complejos en plantas mineras de primer nivel.</p>
          <div className="grid-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))' }}>
            {[
              { title: 'Planta de Filtrado', desc: 'Instalación en mina Chungar.', img: 'chungar.webp' },
              { title: 'Planta Piloto', desc: 'Tratamiento de tierras raras en Chile.', img: 'biolantanidos.webp' },
              { title: 'Tratamiento de Aguas', desc: 'Sistema de neutralización y filtrado.', img: 'shahuindo.webp' }
            ].map((proj) => (
              <div key={proj.title} className="card hover-float" style={{ overflow: 'hidden', padding: 0, backgroundColor: '#1e293b', border: '1px solid #334155' }}>
                <div style={{ height: '200px', background: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                  <img src={`/images/${proj.img}`} alt={proj.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
                <div style={{ padding: '1.5rem', textAlign: 'left' }}>
                  <h4 style={{ fontSize: '1.1rem', marginBottom: '0.5rem', color: 'white' }}>{proj.title}</h4>
                  <p style={{ fontSize: '0.85rem', color: '#94a3b8' }}>{proj.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: '3.5rem' }}>
            <Link to="/proyectos" className="btn btn-primary" style={{ padding: '0.8rem 2rem' }}>Explorar Casos de Éxito</Link>
          </div>
        </div>
      </section>

      {/* 7. SECTION: CERTIFICACIONES Y CALIDAD */}
      <section style={{ padding: '4rem 5%', backgroundColor: 'var(--accent-secondary)', color: 'white' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '3rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <Award size={48} opacity={0.9} />
            <div>
              <h3 style={{ fontSize: '1.3rem', fontWeight: 700 }}>ISO 9001:2015</h3>
              <p style={{ opacity: 0.8, fontSize: '0.9rem' }}>Sistemas de Gestión de Calidad</p>
            </div>
          </div>
          <div style={{ width: '1px', height: '50px', background: 'rgba(255,255,255,0.2)' }} className="hide-mobile"></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <ShieldCheck size={48} opacity={0.9} />
            <div>
              <h3 style={{ fontSize: '1.3rem', fontWeight: 700 }}>Seguridad Industrial</h3>
              <p style={{ opacity: 0.8, fontSize: '0.9rem' }}>Protocolos QA/QC y Cero Accidentes</p>
            </div>
          </div>
        </div>
      </section>

      {/* 8. SECTION: CLIENTES Y SECTORES */}
      <section style={{ padding: '6rem 0', backgroundColor: 'var(--bg-primary)', textAlign: 'center', overflow: 'hidden' }}>
        <h2 style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '1rem', padding: '0 5%' }}>
          Confían en Dewatering Solutions
        </h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '3rem', padding: '0 5%' }}>
          Acompañamos a las principales empresas de la región en sus procesos más críticos.
        </p>

        <div className="marquee-container" style={{ marginBottom: '2rem' }}>
          <div className="marquee-content">
            {[
              { id: 'antamina', src: '/clients/antamina.png', alt: 'Antamina' },
              { id: 'cerroverde', src: '/clients/cerroverde.png', alt: 'Cerro Verde' },
              { id: 'lasbambas', src: '/clients/lasbambas.png', alt: 'Las Bambas' },
              { id: 'sedapal', src: '/clients/sedapal.png', alt: 'Sedapal' },
              { id: 'southern', src: '/clients/southern.png', alt: 'Southern Copper' },
              { id: 'buenaventura', src: '/clients/buenaventura.png', alt: 'Buenaventura' },
              { id: 'chinalco', src: '/clients/chinalco.png', alt: 'Chinalco' },
              { id: 'antamina2', src: '/clients/antamina.png', alt: 'Antamina' },
              { id: 'cerroverde2', src: '/clients/cerroverde.png', alt: 'Cerro Verde' },
              { id: 'lasbambas2', src: '/clients/lasbambas.png', alt: 'Las Bambas' },
              { id: 'sedapal2', src: '/clients/sedapal.png', alt: 'Sedapal' },
              { id: 'southern2', src: '/clients/southern.png', alt: 'Southern Copper' },
              { id: 'buenaventura2', src: '/clients/buenaventura.png', alt: 'Buenaventura' },
              { id: 'chinalco2', src: '/clients/chinalco.png', alt: 'Chinalco' }
            ].map((client) => (
              <div key={client.id} className="marquee-item" style={{ background: 'transparent', border: 'none', padding: '0 2.5rem', boxShadow: 'none' }}>
                <img
                  src={client.src}
                  alt={client.alt}
                  style={{
                    height: '85px',
                    width: 'auto',
                    maxWidth: '220px',
                    objectFit: 'contain',
                    filter: 'grayscale(100%) opacity(0.6)',
                    transition: 'all 0.4s ease',
                    cursor: 'pointer'
                  }}
                  onMouseOver={e => {
                    e.currentTarget.style.filter = 'grayscale(0%) opacity(1)';
                    e.currentTarget.style.transform = 'scale(1.12)';
                  }}
                  onMouseOut={e => {
                    e.currentTarget.style.filter = 'grayscale(100%) opacity(0.6)';
                    e.currentTarget.style.transform = 'scale(1)';
                  }}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="marquee-container">
          <div className="marquee-content reverse">
            {[
              'Sector Minero', 'Tratamiento de Aguas', 'Industria Metalúrgica',
              'Procesos Químicos', 'Agroindustria', 'Ingeniería Civil',
              'Sector Minero', 'Tratamiento de Aguas', 'Industria Metalúrgica',
              'Procesos Químicos', 'Agroindustria', 'Ingeniería Civil'
            ].map((sector, idx) => (
              <div key={idx} className="marquee-item" style={{ backgroundColor: 'var(--bg-primary)' }}>
                <Target size={20} color="var(--accent-primary)" /> {sector}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. SECTION: CONTACTO RÁPIDO */}
      <section id="contacto" style={{ padding: '6rem 5%', backgroundColor: 'var(--bg-primary)', position: 'relative', overflow: 'hidden' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', gap: '4rem', alignItems: 'center', flexWrap: 'wrap', position: 'relative', zIndex: 1 }}>
          <div style={{ flex: '1 1 400px' }}>
            <div style={{ display: 'inline-block', padding: '0.3rem 1rem', background: 'var(--accent-primary)', color: 'white', borderRadius: '50px', fontSize: '0.8rem', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase', marginBottom: '1.5rem' }}>Contáctenos</div>
            <h2 style={{ fontSize: '2.6rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '1.5rem', lineHeight: 1.1 }}>¿Requiere cotizar un <span style={{ color: 'var(--accent-primary)' }}>servicio o equipo?</span></h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '1.08rem', marginBottom: '2.5rem', lineHeight: 1.7 }}>
              Cuéntenos su desafío operativo (caudal, porcentaje de sólidos, metas de humedad) y nuestros ingenieros le prepararán una propuesta técnico-económica a medida.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', color: 'var(--text-primary)', fontWeight: 500, backgroundColor: 'var(--bg-secondary)', padding: '1rem', borderRadius: '12px', boxShadow: 'var(--shadow-sm)' }}>
              <div style={{ width: 48, height: 48, borderRadius: '12px', background: 'var(--accent-light)', color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Mail size={20} /></div>
              <div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Correo Comercial Directo</div>
                <div style={{ fontWeight: 700 }}>jose.chunga@dewatering.pe</div>
              </div>
            </div>
          </div>

          <div style={{ flex: '1 1 400px' }}>
            <div className="card" style={{ padding: '2.5rem', background: 'var(--bg-secondary)', boxShadow: 'var(--shadow-lg)', border: 'none' }}>
              <h3 style={{ fontSize: '1.5rem', marginBottom: '1.5rem', color: 'var(--text-primary)' }}>Solicitud de Evaluación</h3>

              {formStatus.status === 'success' ? (
                <div style={{ padding: '1.5rem', textAlign: 'center', borderRadius: '12px' }}>
                  <div style={{ color: 'var(--success)', background: 'rgba(16,185,129,0.1)', padding: '1.5rem', borderRadius: '12px', marginBottom: '1.5rem' }}>
                    <CheckCircle2 size={48} style={{ margin: '0 auto 1rem' }} />
                    <h4 style={{ marginBottom: '0.5rem', fontSize: '1.2rem' }}>¡Solicitud Recibida en nuestro CRM!</h4>
                    <p style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>{formStatus.message}</p>
                  </div>
                  <Link to="/register" className="btn btn-primary w-full" style={{ justifyContent: 'center' }}>
                    Solicitar Acceso al Portal B2B
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleFormSubmit}>
                  <div className="input-group">
                    <label className="input-label">Nombre Completo</label>
                    <input type="text" className="input-control" name="contact_name" value={formData.contact_name} onChange={handleInputChange} required placeholder="Ej. Juan Pérez" />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Correo Corporativo</label>
                    <input type="email" className="input-control" name="contact_email" value={formData.contact_email} onChange={handleInputChange} required placeholder="juan@minera.com" />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Empresa / Unidad Minera</label>
                    <input type="text" className="input-control" name="company_name" value={formData.company_name} onChange={handleInputChange} required placeholder="Compañía Minera..." />
                  </div>
                  <div className="input-group">
                    <label className="input-label">Servicio de Interés</label>
                    <select className="input-control" name="service_interest" value={formData.service_interest} onChange={handleInputChange} required>
                      <option value="">Seleccione una opción</option>
                      <option value="Filtración">Filtración a Presión / Vacío</option>
                      <option value="Espesamiento">Espesamiento y Reología</option>
                      <option value="Pilotaje">Pilotaje Industrial en Planta</option>
                      <option value="Equipos">Suministro de Equipos</option>
                      <option value="Overhaul">Montaje y Overhaul ISO 9001</option>
                    </select>
                  </div>
                  <div className="input-group">
                    <label className="input-label">Mensaje Técnico</label>
                    <textarea className="input-control" name="message" value={formData.message} onChange={handleInputChange} rows="3" placeholder="Detalle caudal, %Cp o equipo requerido..."></textarea>
                  </div>
                  <button type="submit" className="btn btn-primary w-full" disabled={formStatus.status === 'loading'} style={{ marginTop: '1rem', padding: '0.85rem' }}>
                    {formStatus.status === 'loading' ? 'Enviando...' : 'Enviar Solicitud'} <ArrowRight size={16}/>
                  </button>
                  {formStatus.status === 'error' && <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginTop: '1rem', textAlign: 'center' }}>{formStatus.message}</p>}
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
