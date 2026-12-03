import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FlaskConical, Droplets, Wrench, Microscope, Settings, ChevronRight } from 'lucide-react';
import api from '../../services/api.js';

const FALLBACK_CATEGORIAS = [
  {
    titulo: 'Pruebas y Ensayos Metalúrgicos de Laboratorio',
    icono: Microscope,
    color: '#3b82f6',
    img: '/images/laboratorio.webp',
    servicios: [
      'Ensayos de sedimentación estática y dinámica.',
      'Ensayos de filtración a vacío y alta presión (16 bar).',
      'Reología de pulpas minerales y medición de Yield Stress.',
      'Screening y dosificación óptima de floculantes.',
      'Ensayos de flotación batch y continua.',
      'Lixiviación en columna y agitación.'
    ]
  },
  {
    titulo: 'Pilotajes Industriales In-Situ y Aguas',
    icono: Droplets,
    color: '#10b981',
    img: '/images/planta-movil.webp',
    servicios: [
      'Operación de planta móvil de filtro prensa en unidad minera.',
      'Pilotaje continuo de espesamiento High-Rate.',
      'Tratamiento y neutralización de aguas ácidas de mina (ARD).'
    ]
  },
  {
    titulo: 'Montaje, Comisionamiento y Overhaul ISO 9001',
    icono: Wrench,
    color: '#f59e0b',
    img: '/images/mantenimiento.webp',
    servicios: [
      'Montaje electromecánico y puesta en marcha (Commissioning).',
      'Overhaul mayor con ensayos NDT y prueba hidrostática.',
      'Emisión de Dossier de Calidad (Turnover Package).'
    ]
  }
];

const ServiciosPage = () => {
  const [liveServices, setLiveServices] = useState([]);

  useEffect(() => {
    let active = true;
    api.get('/services')
      .then(res => { if (active) setLiveServices(res.data?.services || []); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <section style={{
        background: 'linear-gradient(rgba(10, 22, 40, 0.78), rgba(10, 22, 40, 0.9)), url("/images/laboratorio.webp")',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        padding: '6rem 5%',
        textAlign: 'center',
        color: 'white'
      }}>
        <div style={{ maxWidth: '900px', margin: '0 auto' }}>
          <div style={{ width: 60, height: 60, borderRadius: '15px', background: 'rgba(59, 130, 246, 0.25)', border: '1px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', color: 'white' }}>
            <Settings size={30} />
          </div>
          <h1 style={{ fontSize: 'clamp(2.2rem, 4vw, 3.3rem)', fontWeight: 800, marginBottom: '1.2rem', color: 'white', letterSpacing: '-0.8px' }}>
            Catálogo de Servicios Especializados
          </h1>
          <p style={{ fontSize: '1.15rem', color: '#cbd5e1', lineHeight: 1.6, fontWeight: 300 }}>
            Convertimos los desafíos metalúrgicos de su planta concentradora en eficiencia operativa comprobada bajo norma ISO 9001:2015.
          </p>
        </div>
      </section>

      {liveServices.length > 0 && (
        <section style={{ padding: '4rem 5% 1rem', backgroundColor: 'var(--bg-primary)' }}>
          <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
            <h2 style={{ fontSize: '1.85rem', fontWeight: 800, marginBottom: '1.5rem' }}>
              Ensayos y Servicios Registrados ({liveServices.length})
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '1.25rem' }}>
              {liveServices.map(s => (
                <div key={s.id} className="card hover-float" style={{ padding: '1.5rem' }}>
                  <span style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--accent-primary)', textTransform: 'uppercase' }}>
                    {s.category_name || 'Ingeniería Metalúrgica'}
                  </span>
                  <h3 style={{ fontSize: '1.08rem', margin: '0.4rem 0 0.6rem' }}>{s.name}</h3>
                  <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.55, margin: 0 }}>
                    {s.short_description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section style={{ padding: '4rem 5%', backgroundColor: 'var(--bg-primary)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '3.5rem' }}>
          {FALLBACK_CATEGORIAS.map((cat) => (
            <div key={cat.titulo} className="hover-float" style={{
              backgroundColor: 'var(--bg-secondary)',
              borderRadius: '20px',
              border: '1px solid var(--border-color)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column'
            }}>
              <div style={{ height: '240px', backgroundColor: 'var(--border-color)', position: 'relative' }}>
                <img src={cat.img} alt={cat.titulo} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
              <div style={{ padding: '1.75rem 2.5rem', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                <div style={{ width: 48, height: 48, borderRadius: '12px', backgroundColor: `${cat.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <cat.icono size={25} color={cat.color} />
                </div>
                <h2 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)' }}>{cat.titulo}</h2>
              </div>

              <div style={{ padding: '2.25rem 2.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.25rem' }}>
                {cat.servicios.map((servicio) => (
                  <div key={servicio} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                    <ChevronRight size={18} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span style={{ fontSize: '1rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      {servicio}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section style={{ padding: '5.5rem 5%', backgroundColor: 'var(--bg-secondary)', textAlign: 'center', borderTop: '1px solid var(--border-color)' }}>
        <div style={{ maxWidth: '700px', margin: '0 auto' }}>
          <FlaskConical size={48} color="var(--accent-primary)" style={{ margin: '0 auto 1.5rem' }} />
          <h2 style={{ fontSize: '2.1rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '1.2rem' }}>
            ¿Necesita caracterizar una muestra o desplegar una planta piloto?
          </h2>
          <p style={{ fontSize: '1.05rem', color: 'var(--text-secondary)', marginBottom: '2rem' }}>
            Coordine hoy mismo el envío de muestras a nuestro laboratorio o solicite una visita técnica a su unidad minera.
          </p>
          <Link to="/contacto" className="btn btn-primary" style={{ padding: '0.85rem 2.2rem', fontSize: '1.05rem' }}>
            Solicitar Asesoría Técnica
          </Link>
        </div>
      </section>
    </div>
  );
};

export default ServiciosPage;
