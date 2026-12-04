import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import api from '../../services/api.js';
import { contactLink, serviceArea, SERVICE_AREAS } from './catalog.js';

export default function ServiciosPage() {
  const [services, setServices] = useState([]);
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get('categoria');
  const activeArea = SERVICE_AREAS.find(area => area.key === category);
  const areas = activeArea ? [activeArea] : SERVICE_AREAS;

  useEffect(() => {
    const controller = new AbortController();
    api.get('/services', { signal: controller.signal })
      .then(({ data }) => setServices((data.services || []).filter(service => service.is_active !== false)))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  return (
    <>
      <section className="catalog-hero" style={{ '--catalog-hero-image': 'url(/images/laboratorio.webp)' }}>
        <h1>Servicios especializados</h1>
        <p>Ensayos metalúrgicos, plantas piloto y puesta en marcha para operaciones mineras.</p>
      </section>
      <section className="catalog-shell">
        <div className="catalog-filters" aria-label="Áreas de servicio">
          <button type="button" aria-pressed={!activeArea} onClick={() => setSearchParams({})}>Todas las áreas</button>
          {SERVICE_AREAS.map(area => <button type="button" key={area.key} aria-pressed={activeArea?.key === area.key} onClick={() => setSearchParams({ categoria: area.key })}>{area.label}</button>)}
        </div>
        <div className="catalog-grid">
          {areas.map(area => {
            const registered = services.filter(service => serviceArea(service).key === area.key);
            return (
              <article key={area.key} className="card catalog-card">
                <img src={`/images/${area.image}.webp`} alt="" loading="lazy" />
                <div className="catalog-card-body">
                  <h2>{area.label}</h2>
                  <ul className="catalog-scope">
                    {registered.length ? registered.map(service => <li key={service.id}>
                      <strong>{service.name}</strong>
                      <p>{service.short_description}</p>
                      <Link to={contactLink(service.name, 'servicio')}>Solicitar este servicio <span className="sr-only">({service.name})</span></Link>
                    </li>) : area.scope.map(item => <li key={item}>{item}</li>)}
                  </ul>
                  <Link className="btn btn-primary" to={contactLink(area.label, 'servicio')}>Consultar por esta área <ArrowRight size={16} /></Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
