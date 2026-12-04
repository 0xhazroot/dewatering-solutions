import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Cog, Droplets, Filter, Layers, Package, Waves } from 'lucide-react';
import FormDialog from '../../components/FormDialog.jsx';
import api from '../../services/api.js';
import { PRODUCT_CATEGORIES, contactLink, normalizeText, productCategory, productImage } from './catalog.js';

const CATEGORY_ICONS = [Filter, Layers, Waves, Droplets, Cog];

function specifications(value) {
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) || {};
    } catch {
      return { Detalle: value };
    }
  }
  return value || {};
}

function formatSpecification(value) {
  if (Array.isArray(value)) return value.map(formatSpecification).join(', ');
  if (value && typeof value === 'object') {
    return Object.entries(value).map(([key, detail]) => `${key.replaceAll('_', ' ')}: ${formatSpecification(detail)}`).join(' · ');
  }
  if (typeof value === 'boolean') return value ? 'Sí' : 'No';
  return value ?? '—';
}

function ProductSheet({ product, onClose }) {
  const entries = Object.entries(specifications(product.specifications));
  return (
    <FormDialog title={product.name} onClose={onClose}>
      <img className="product-sheet-image" src={productImage(product)} alt={product.name} />
      <div className="product-sheet-detail">
        <p><strong>Origen</strong> {product.origin || 'Por confirmar'}</p>
        <p>{product.full_description || product.short_description}</p>
        {entries.length > 0 ? <div className="operations-table"><table>
          <caption>Especificaciones técnicas</caption>
          <tbody>{entries.map(([name, value]) => <tr key={name}>
            <th scope="row">{name.replaceAll('_', ' ')}</th><td>{formatSpecification(value)}</td>
          </tr>)}</tbody>
        </table></div> : <p>Solicite las especificaciones al equipo comercial.</p>}
        <Link className="btn btn-primary" to={contactLink(product.name, 'equipo')}>Solicitar cotización <ArrowRight size={16} /></Link>
      </div>
    </FormDialog>
  );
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
  const [products, setProducts] = useState([]);
  const [loadState, setLoadState] = useState('loading');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const category = PRODUCT_CATEGORIES.find(item => item.key === searchParams.get('categoria'));

  useEffect(() => {
    const controller = new AbortController();
    api.get('/products', { signal: controller.signal }).then(({ data }) => {
      setProducts((data.products || []).filter(item => item.is_active !== false));
      setLoadState('ready');
    }).catch(() => {
      if (!controller.signal.aborted) setLoadState('error');
    });
    return () => controller.abort();
  }, []);

  const matching = products.filter(product => normalizeText(
    [product.name, product.category, JSON.stringify(product.specifications)].join(' ')
  ).includes(normalizeText(search.trim())));
  const parts = REPUESTOS.filter(item => normalizeText(item.nombre + ' ' + item.desc).includes(normalizeText(search.trim())));
  const filtered = category ? matching.filter(product => productCategory(product)?.key === category.key) : matching;
  const showParts = !category || category.key === 'repuestos';

  return (
    <>
      <section className="catalog-hero" style={{ '--catalog-hero-image': 'url(/images/filtro-prensa.webp)' }}>
        <h1>Catálogo de equipos</h1>
        <p>Maquinaria para filtración a presión, espesamiento y bombeo de pulpas abrasivas.</p>
      </section>
      <section className="catalog-shell">
        <div className="catalog-filters" aria-label="Categorías de equipos">
          <button type="button" aria-pressed={!category} onClick={() => setSearchParams({})}><Package size={17} /> Todos <span>{matching.length + parts.length}</span></button>
          {PRODUCT_CATEGORIES.map((item, index) => {
            const Icon = CATEGORY_ICONS[index];
            const count = matching.filter(product => productCategory(product)?.key === item.key).length + (item.key === 'repuestos' ? parts.length : 0);
            return <button type="button" key={item.key} aria-pressed={category?.key === item.key} onClick={() => setSearchParams({ categoria: item.key })}>
              <Icon size={17} /> {item.label} <span>{count}</span>
            </button>;
          })}
        </div>
        <input className="input-control catalog-search" type="search" placeholder="Buscar por equipo o especificación" aria-label="Buscar por equipo o especificación" value={search} onChange={event => setSearch(event.target.value)} />
        {loadState === 'loading' && <p role="status">Cargando equipos…</p>}
        {loadState === 'error' && <p role="alert">El catálogo de equipos no está disponible por el momento.</p>}
        {loadState === 'ready' && !filtered.length && (!showParts || !parts.length) && <p>No hay equipos que coincidan con la búsqueda.</p>}
        <div className="catalog-grid">
          {filtered.map(product => <article key={product.id} className="card catalog-card">
            <img src={productImage(product)} alt="" loading="lazy" />
            <div className="catalog-card-body">
              <span className="catalog-label">{product.category}</span>
              <h2>{product.name}</h2>
              <p>{product.short_description}</p>
              <button className="btn btn-ghost" onClick={() => setSelected(product)}>Ver ficha técnica <ArrowRight size={16} /></button>
            </div>
          </article>)}
          {showParts && parts.map(part => <article key={part.nombre} className="card catalog-card">
            <img src="/images/mantenimiento.webp" alt="" loading="lazy" />
            <div className="catalog-card-body">
              <span className="catalog-label">Repuestos y postventa</span>
              <h2>{part.nombre}</h2>
              <p>{part.desc}</p>
              <Link className="btn btn-ghost" to={contactLink(part.nombre, 'equipo')}>Consultar disponibilidad <ArrowRight size={16} /></Link>
            </div>
          </article>)}
        </div>
      </section>
      {!category && !search && <section className="catalog-shell">
        <h2>Marcas representadas</h2>
        <div className="catalog-grid">
          {MARCAS.map(brand => <article key={brand.nombre} className="card catalog-card">
            <img src={brand.img} alt="" loading="lazy" />
            <div className="catalog-card-body">
              <span className="catalog-label">{brand.pais}</span>
              <h3>{brand.nombre}</h3>
              <p>{brand.especialidad}</p>
              <p>{brand.descripcion}</p>
              <ul className="catalog-scope">{brand.productos.map(item => <li key={item}>{item}</li>)}</ul>
            </div>
          </article>)}
        </div>
      </section>}
      {selected && <ProductSheet product={selected} onClose={() => setSelected(null)} />}
    </>
  );
};

export default ProductosPage;
