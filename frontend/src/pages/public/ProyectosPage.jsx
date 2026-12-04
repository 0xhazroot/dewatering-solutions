import { useState } from 'react';
import { MapPin, Award } from 'lucide-react';

const ProyectosPage = () => {
  const [country, setCountry] = useState('Todos');
  const proyectos = [
    {
      titulo: 'Planta de Filtrado de Relaves Chungar',
      cliente: 'VOLCAN',
      pais: 'Perú',
      tipo: 'Filtración a Presión',
      desc: 'Implementación y soporte en la planta de filtrado para el manejo eficiente de relaves mineros.',
      img: '/images/chungar.webp'
    },
    {
      titulo: 'Pilotaje Tierras Raras con Carbonato',
      cliente: 'Biolantánidos',
      pais: 'Chile',
      tipo: 'Planta Piloto de Lixiviación',
      desc: 'Desarrollo de pilotaje especializado para la extracción y recuperación de tierras raras.',
      img: '/images/biolantanidos.webp'
    },
    {
      titulo: 'Tratamiento de Aguas Ácidas',
      cliente: 'Minera Shahuindo',
      pais: 'Perú',
      tipo: 'Planta Piloto Móvil',
      desc: 'Pruebas de neutralización, oxidación y sedimentación usando nuestra unidad móvil de tratamiento.',
      img: '/images/shahuindo.webp'
    },
    {
      titulo: 'Planta de Filtración de Salmueras de Litio',
      cliente: 'Punamining',
      pais: 'Argentina',
      tipo: 'Comisionamiento',
      desc: 'Instalación, comisionamiento y pruebas de laboratorio para la recuperación de litio.',
      img: '/images/punamining.webp'
    },
    {
      titulo: 'Auditorías de Proceso Metalúrgico',
      cliente: 'Cerro Verde y Marcobre',
      pais: 'Perú',
      tipo: 'Auditoría',
      desc: 'Evaluación y optimización de las etapas de separación sólido-líquido en grandes operaciones de cobre.',
      img: '/images/cerro-verde.webp'
    },
    {
      titulo: 'Diseño e Ingeniería de Planta Paltarrumi',
      cliente: 'Paltarrumi',
      pais: 'Perú',
      tipo: 'Ingeniería',
      desc: 'Diseño de la Planta de sedimentación y filtración de concentrado.',
      img: '/images/paltarrumi.webp'
    }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      
      {/* HERO SECTION */}
      <section style={{
        background: 'linear-gradient(rgba(10, 22, 40, 0.78), rgba(10, 22, 40, 0.9)), url("/images/cerro-verde.webp")',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        padding: '6rem 5%',
        textAlign: 'center',
        color: 'white'
      }}>
        <div style={{ maxWidth: '900px', margin: '0 auto' }}>
          <div style={{ width: 60, height: 60, borderRadius: '15px', background: 'rgba(16, 185, 129, 0.22)', border: '1px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', color: '#34d399' }}>
            <Award size={30} />
          </div>
          <h1 style={{ fontSize: 'clamp(2.2rem, 4vw, 3.3rem)', fontWeight: 800, marginBottom: '1.2rem', color: 'white', letterSpacing: '-0.8px' }}>
            Experiencia y Casos de Éxito
          </h1>
          <p style={{ fontSize: '1.15rem', color: '#cbd5e1', lineHeight: 1.6, fontWeight: 300 }}>
            Nuestra experiencia internacional nos permite abordar los proyectos más complejos de la minería moderna con soluciones comprobadas y resultados medibles.
          </p>
        </div>
      </section>

      {/* GALERIA DE PROYECTOS */}
      <section style={{ padding: '4rem 5% 6rem', backgroundColor: 'var(--bg-primary)' }}>
        <div className="catalog-filters project-filters" aria-label="Filtrar proyectos por país">
          {['Todos', 'Perú', 'Chile', 'Argentina'].map(option => (
            <button type="button" key={option} aria-pressed={country === option} onClick={() => setCountry(option)}><MapPin size={16} />{option}</button>
          ))}
        </div>
        <div className="catalog-grid project-filters">
          
          {proyectos.filter(proyecto => country === 'Todos' || proyecto.pais === country).map(proy => (
            <div key={proy.titulo} className="card hover-float" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <div style={{ height: '220px', backgroundColor: 'var(--border-color)', position: 'relative' }}>
                <img 
                  src={proy.img} 
                  alt={proy.titulo} 
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
              <div style={{ padding: '2rem', display: 'flex', flexDirection: 'column', flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 600, backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)', padding: '0.3rem 0.8rem', borderRadius: '20px' }}>
                    {proy.tipo}
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    <MapPin size={14} /> {proy.pais}
                  </span>
                </div>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.5rem', lineHeight: 1.3 }}>
                  {proy.titulo}
                </h2>
                <h3 style={{ fontSize: '1rem', color: 'var(--accent-primary)', marginBottom: '1rem', fontWeight: 750 }}>
                  {proy.cliente}
                </h3>
                <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
                  {proy.desc}
                </p>
              </div>
            </div>
          ))}

        </div>
      </section>

    </div>
  );
};

export default ProyectosPage;
