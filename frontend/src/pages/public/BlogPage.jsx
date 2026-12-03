import { useState } from 'react';
import { BookOpen, Calendar, Clock, ArrowLeft, User } from 'lucide-react';
import { Link } from 'react-router-dom';

const ARTICULOS = [
  {
    slug: 'filtrado-relaves-secos',
    titulo: 'Filtrado de relaves: la ruta hacia depósitos secos (Dry Stacking)',
    categoria: 'Relaves',
    fecha: '2026-10-18',
    lectura: 6,
    autor: 'Ing. José Chunga',
    imagen: '/images/filtro-prensa.webp',
    resumen: 'Cómo los filtros prensa de alta presión permiten reducir la humedad del relave por debajo del 15% y eliminar riesgos de presas convencionales.',
    contenido: [
      'El almacenamiento de relaves en forma de pila seca (dry stacking) se ha convertido en la alternativa más segura frente a las presas convencionales. La clave está en lograr una humedad residual menor al 15% en peso.',
      'Los filtros prensa de cámaras y membranas, operando a presiones de 12 a 16 bar, permiten alcanzar humedades de 12–14% en relaves de cobre con granulometrías P80 de 45 a 75 µm.',
      'Factores críticos: porcentaje de sólidos en la alimentación (recomendado >55% Cp mediante espesamiento previo), selección correcta de telas filtrantes y ciclos de soplado optimizados.',
      'En Dewatering Solutions realizamos ensayos de filtración a escala laboratorio y pilotaje in-situ para dimensionar con precisión el área de filtración requerida antes de la inversión.'
    ]
  },
  {
    slug: 'floculantes-espesadores',
    titulo: 'Selección de floculantes: el factor oculto en la eficiencia de espesadores',
    categoria: 'Espesamiento',
    fecha: '2026-09-02',
    lectura: 5,
    autor: 'Ing. Alfonso Galván',
    imagen: '/images/espesador-roytec.webp',
    resumen: 'Una dosificación incorrecta de polímero puede reducir la capacidad del espesador hasta en un 40%. Te explicamos cómo optimizarla.',
    contenido: [
      'El floculante es responsable de agregar partículas finas en flóculos de mayor tamaño que sedimentan rápidamente. Su elección depende de la mineralogía, pH y química del agua de proceso.',
      'Los ensayos de screening en probeta permiten comparar polímeros aniónicos de diferente peso molecular y densidad de carga, midiendo velocidad de sedimentación y claridad del sobrenadante.',
      'Una dosis típica oscila entre 15 y 30 g/t. Sobredosificar genera viscosidad excesiva en el underflow y aumenta el costo operativo.',
      'Recomendamos implementar control automático de dosificación en función de la turbidez del overflow y del flujo másico de alimentación.'
    ]
  },
  {
    slug: 'mantenimiento-filtro-prensa',
    titulo: '5 claves de mantenimiento preventivo para filtros prensa',
    categoria: 'Mantenimiento',
    fecha: '2026-07-21',
    lectura: 4,
    autor: 'Equipo de Servicio Técnico',
    imagen: '/images/mantenimiento.webp',
    resumen: 'Prolonga la vida útil de placas, telas y sistema hidráulico con estas prácticas validadas en más de 40 overhauls.',
    contenido: [
      '1. Inspección diaria de telas: detectar roturas o colmatación evita pérdida de sólidos en el filtrado.',
      '2. Lavado periódico de telas con agua a alta presión o ácido diluido según el tipo de mineral.',
      '3. Control del aceite hidráulico: análisis de partículas (NAS 1638) cada 500 horas.',
      '4. Verificación de alineamiento de placas y estado de las juntas para evitar fugas a 16 bar.',
      '5. Calibración de instrumentación (transmisores de presión y finales de carrera) y revisión de la lógica PLC.'
    ]
  }
];

const BlogPage = () => {
  const [active, setActive] = useState(null);

  if (active) {
    return (
      <article style={{ maxWidth: 820, margin: '0 auto', padding: '3rem 5%' }}>
        <button className="btn-outline" onClick={() => setActive(null)} style={{ marginBottom: '1.5rem' }}><ArrowLeft size={16} /> Volver al blog</button>
        <img src={active.imagen} alt={active.titulo} style={{ width: '100%', height: 320, objectFit: 'cover', borderRadius: 20, marginBottom: '1.5rem' }} />
        <span className="badge" style={{ background: 'var(--accent-light)', color: 'var(--accent-primary)' }}>{active.categoria}</span>
        <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.3rem)', margin: '0.8rem 0' }}>{active.titulo}</h1>
        <div style={{ display: 'flex', gap: '1.25rem', color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
          <span style={{ display: 'flex', gap: 5, alignItems: 'center' }}><User size={14} /> {active.autor}</span>
          <span style={{ display: 'flex', gap: 5, alignItems: 'center' }}><Calendar size={14} /> {new Date(active.fecha).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          <span style={{ display: 'flex', gap: 5, alignItems: 'center' }}><Clock size={14} /> {active.lectura} min</span>
        </div>
        {active.contenido.map((p, i) => <p key={i} style={{ lineHeight: 1.85, marginBottom: '1.2rem', color: 'var(--text-primary)' }}>{p}</p>)}
        <div className="card" style={{ padding: '1.5rem', marginTop: '2rem', textAlign: 'center' }}>
          <h3 style={{ marginBottom: '0.5rem' }}>¿Necesitas asesoría técnica para tu planta?</h3>
          <Link to="/contacto" className="btn btn-primary">Contactar a un especialista</Link>
        </div>
      </article>
    );
  }

  return (
    <div>
      <section style={{
        background: 'linear-gradient(rgba(10, 22, 40, 0.78), rgba(10, 22, 40, 0.9)), url("/images/planta-movil.webp")',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        color: 'white',
        padding: '5.5rem 5% 4.5rem',
        textAlign: 'center'
      }}>
        <BookOpen size={44} style={{ marginBottom: '1rem', opacity: 0.95 }} />
        <h1 style={{ fontSize: 'clamp(2.2rem, 4vw, 3.3rem)', fontWeight: 800, marginBottom: '0.9rem', letterSpacing: '-0.8px' }}>Blog Técnico</h1>
        <p style={{ fontSize: '1.15rem', color: '#cbd5e1', maxWidth: 700, margin: '0 auto', lineHeight: 1.6, fontWeight: 300 }}>Artículos de ingeniería sobre separación sólido-líquido, relaves y buenas prácticas operativas en minería.</p>
      </section>
      <section style={{ padding: '3.5rem 5%', maxWidth: 1250, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.75rem' }}>
        {ARTICULOS.map(a => (
          <div key={a.slug} className="card hover-float" style={{ overflow: 'hidden', cursor: 'pointer', display: 'flex', flexDirection: 'column' }} onClick={() => { setActive(a); window.scrollTo(0, 0); }}>
            <img src={a.imagen} alt={a.titulo} style={{ width: '100%', height: 190, objectFit: 'cover' }} loading="lazy" />
            <div style={{ padding: '1.4rem', display: 'flex', flexDirection: 'column', flex: 1 }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent-primary)' }}>{a.categoria}</span>
              <h3 style={{ fontSize: '1.08rem', margin: '0.5rem 0' }}>{a.titulo}</h3>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', flex: 1, lineHeight: 1.6 }}>{a.resumen}</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '1rem' }}>
                <span>{new Date(a.fecha).toLocaleDateString('es-PE')}</span>
                <span>{a.lectura} min de lectura →</span>
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
};

export default BlogPage;
