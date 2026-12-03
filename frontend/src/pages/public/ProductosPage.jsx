import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, Cog, ArrowRight, ShieldCheck } from 'lucide-react';
import api from '../../services/api.js';

function resolveEquipImg(p) {
  if (Array.isArray(p.image_urls) && p.image_urls.length > 0) return p.image_urls[0];
  const cat = (p.category || '').toLowerCase();
  if (cat.includes('filtro')) return '/images/filtro-prensa.webp';
  if (cat.includes('espesador')) return '/images/espesador-roytec.webp';
  if (cat.includes('bomba')) return '/images/bomba-pemo.webp';
  return '/images/centrifuga.webp';
}

const MARCAS = [
  {
    nombre: 'Fraccaroli & Balzan',
    pais: 'Italia',
    especialidad: 'Filtros Prensa Automatizados',
    descripcion: 'Equipos full automatizados con monitoreo remoto y más de 3,000 instalaciones en el mundo para tratamiento de relaves y concentrados.',
    productos: ['Filtros Prensa FPA-1500 / FPM-800', 'Plantas de Clarificación de Agua'],
    img: '/images/filtro-prensa.webp'
  },
  {
    nombre: 'ROYTEC Global',
    pais: 'Sudáfrica',
    especialidad: 'Espesadores High-Rate y Paste',
    descripcion: 'Especialistas en separación sólido-líquido de alto tonelaje con sistemas de auto-dilución feedwell.',
    productos: ['Espesadores de Alta Tasa EAC-20', 'Espesadores de Pasta', 'Clarificadores Pinned-Bed'],
    img: '/images/espesador-roytec.webp'
  },
  {
    nombre: 'Bombas PEMO',
    pais: 'Italia',
    especialidad: 'Bombeo de Pulpas Abrasivas',
    descripcion: 'Bombas centrífugas antiabrasivas con succión lateral diseñadas para alimentación de filtros prensa hasta 20 bar.',
    productos: ['Series Horizontales BA-200', 'Bombas Verticales y Sumergibles', 'Revestimiento Alto Cromo / Caucho'],
    img: '/images/bomba-pemo.webp'
  },
  {
    nombre: 'Solids Control',
    pais: 'Italia / Global',
    especialidad: 'Centrífugas Decanter y Pusher',
    descripcion: 'Deshidratación centrífuga continua hasta 3,000 G para lodos ultrafinos, litio y procesos hidrometalúrgicos.',
    productos: ['Decanter Centrífugo DC-450', 'Centrífugas Pusher'],
    img: '/images/centrifuga.webp'
  }
];

const REPUESTOS = [
  { nombre: 'Placas Filtrantes PPH', desc: 'Placas de cámara y membrana certificadas para operación continua hasta 16 bar.' },
  { nombre: 'Telas y Lonas Monofilamento', desc: 'Selección de permeabilidad CFM en polipropileno, poliéster y poliamida.' },
  { nombre: 'Overhaul Hidráulico y PLC', desc: 'Reacondicionamiento integral con pruebas hidrostáticas y Dossier ISO 9001.' },
  { nombre: 'Fabricación Metalmecánica', desc: 'Mecanizado y suministro de repuestos críticos bajo plano.' }
];

const ProductosPage = () => {
  const [catalogProducts, setCatalogProducts] = useState([]);

  useEffect(() => {
    let active = true;
    api.get('/products')
      .then(res => { if (active) setCatalogProducts(res.data?.products || []); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <section style={{
        background: 'linear-gradient(rgba(10, 22, 40, 0.78), rgba(10, 22, 40, 0.9)), url("/images/filtro-prensa.webp")',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        padding: '6rem 5%',
        textAlign: 'center',
        color: 'white'
      }}>
        <div style={{ maxWidth: '900px', margin: '0 auto' }}>
          <div style={{ width: 60, height: 60, borderRadius: '15px', background: 'rgba(59, 130, 246, 0.25)', border: '1px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', color: 'white' }}>
            <Package size={30} />
          </div>
          <h1 style={{ fontSize: 'clamp(2.2rem, 4vw, 3.3rem)', fontWeight: 800, marginBottom: '1.2rem', color: 'white', letterSpacing: '-0.8px' }}>
            Catálogo de Equipos y Marcas Representadas
          </h1>
          <p style={{ fontSize: '1.15rem', color: '#cbd5e1', lineHeight: 1.6, fontWeight: 300 }}>
            Tecnología europea y sudafricana de alto rendimiento para filtración a presión, espesamiento y bombeo de pulpas abrasivas.
          </p>
        </div>
      </section>

      {catalogProducts.length > 0 && (
        <section style={{ padding: '4.5rem 5% 2rem', backgroundColor: 'var(--bg-primary)' }}>
          <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--accent-primary)', textTransform: 'uppercase', letterSpacing: 1 }}>Stock & Suministro Directo</span>
                <h2 style={{ fontSize: '2rem', fontWeight: 800, marginTop: '0.3rem' }}>Modelos Disponibles en Catálogo</h2>
              </div>
              <Link to="/contacto" className="btn btn-primary">Cotizar Equipo <ArrowRight size={16} /></Link>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))', gap: '1.75rem' }}>
              {catalogProducts.map(prod => {
                const specs = typeof prod.specifications === 'string' ? JSON.parse(prod.specifications || '{}') : (prod.specifications || {});
                return (
                  <div key={prod.id} className="card hover-float" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ height: 185, position: 'relative' }}>
                      <img src={resolveEquipImg(prod)} alt={prod.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <span style={{ position: 'absolute', top: 12, right: 12, background: 'rgba(15,23,42,0.85)', color: 'white', padding: '0.25rem 0.75rem', borderRadius: 99, fontSize: '0.75rem', fontWeight: 600 }}>
                        <ShieldCheck size={12} style={{ display: 'inline', marginRight: 4 }} /> {prod.origin || 'Importado'}
                      </span>
                    </div>
                    <div style={{ padding: '1.5rem', flex: 1, display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent-primary)' }}>{prod.category}</span>
                      <h3 style={{ fontSize: '1.15rem', margin: '0.35rem 0 0.65rem' }}>{prod.name}</h3>
                      <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.55, flex: 1, marginBottom: '1rem' }}>{prod.short_description}</p>
                      {Object.keys(specs).length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border-color)' }}>
                          {Object.entries(specs).map(([k, v]) => (
                            <span key={k} style={{ fontSize: '0.74rem', backgroundColor: 'var(--bg-primary)', padding: '0.2rem 0.55rem', borderRadius: 6, color: 'var(--text-primary)', fontWeight: 600 }}>
                              {k.replace(/_/g, ' ')}: {v}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section style={{ padding: '4.5rem 5%', backgroundColor: 'var(--bg-primary)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <h2 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '2rem', textAlign: 'center' }}>Alianzas Tecnológicas Internacionales</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '2.5rem' }}>
            {MARCAS.map((marca) => (
              <div key={marca.nombre} className="card hover-float" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div style={{ height: '210px', backgroundColor: 'var(--border-color)', position: 'relative' }}>
                  <img src={marca.img} alt={marca.nombre} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  <span style={{ position: 'absolute', top: '15px', right: '15px', fontSize: '0.8rem', fontWeight: 600, backgroundColor: 'rgba(255,255,255,0.92)', padding: '0.35rem 0.9rem', borderRadius: '20px', color: 'var(--text-primary)' }}>
                    {marca.pais}
                  </span>
                </div>
                <div style={{ padding: '2rem', display: 'flex', flexDirection: 'column', flex: 1 }}>
                  <h3 style={{ fontSize: '1.55rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 0.35rem 0' }}>{marca.nombre}</h3>
                  <h4 style={{ fontSize: '1rem', color: 'var(--accent-primary)', marginBottom: '0.9rem' }}>{marca.especialidad}</h4>
                  <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '1.5rem', flex: 1 }}>{marca.descripcion}</p>
                  <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1.25rem' }}>
                    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      {marca.productos.map((prod) => (
                        <li key={prod} style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                          <ArrowRight size={14} color="var(--accent-primary)" /> {prod}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section style={{ padding: '5rem 5%', backgroundColor: 'var(--bg-secondary)', borderTop: '1px solid var(--border-color)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '3.5rem' }}>
            <h2 style={{ fontSize: '2.3rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.8rem' }}>Post-Venta, Telas y Repuestos Certificados</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '1.05rem', maxWidth: '620px', margin: '0 auto' }}>Stock permanente de consumibles y rehabilitación integral con garantía de fábrica.</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.75rem' }}>
            {REPUESTOS.map((rep) => (
              <div key={rep.nombre} style={{ padding: '2rem', backgroundColor: 'var(--bg-primary)', borderRadius: '15px', border: '1px solid var(--border-color)' }}>
                <Cog size={30} color="var(--accent-primary)" style={{ marginBottom: '1rem' }} />
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>{rep.nombre}</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.5 }}>{rep.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default ProductosPage;
