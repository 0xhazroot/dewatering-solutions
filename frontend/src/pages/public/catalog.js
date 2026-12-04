export const PRODUCT_CATEGORIES = [
  { key: 'filtros-prensa', label: 'Filtros Prensa', image: 'filtro-prensa', matches: /filtro/ },
  { key: 'espesadores', label: 'Espesadores', image: 'espesador-roytec', matches: /espesador|clarificador/ },
  { key: 'decanters', label: 'Decanters', image: 'centrifuga', matches: /decanter|centrifug/ },
  { key: 'bombas', label: 'Bombas', image: 'bomba-pemo', matches: /bomba/ },
  { key: 'repuestos', label: 'Repuestos', image: 'mantenimiento', matches: /repuesto|consumible|accesorio/ }
];

export const SERVICE_AREAS = [
  {
    key: 'laboratorio', label: 'Laboratorio Metalúrgico', image: 'laboratorio',
    scope: ['Filtración a vacío y presión', 'Sedimentación y reología', 'Flotación y lixiviación']
  },
  {
    key: 'pilotaje', label: 'Pilotaje Industrial y Aguas', image: 'planta-movil',
    scope: ['Filtración móvil en unidad minera', 'Espesamiento continuo', 'Tratamiento de aguas de mina']
  },
  {
    key: 'montaje', label: 'Montaje y Overhaul ISO 9001', image: 'mantenimiento',
    scope: ['Montaje electromecánico y puesta en marcha', 'Reacondicionamiento y ensayos', 'Entrega de dossier de calidad']
  }
];

export function normalizeText(value = '') {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function productCategory(product) {
  const category = normalizeText(product.category);
  return PRODUCT_CATEGORIES.find(item => item.matches.test(category));
}

export function productImage(product) {
  return `/images/${productCategory(product)?.image || 'equipo-dewatering'}.webp`;
}

export function serviceArea(service) {
  const category = normalizeText(`${service.category_name || ''} ${service.slug || ''}`);
  if (/montaje|overhaul|mantenimiento|comision/.test(category)) return SERVICE_AREAS[2];
  if (/pilotaje|aguas|neutraliza/.test(category)) return SERVICE_AREAS[1];
  return SERVICE_AREAS[0];
}

export function serviceImage(service) {
  const ownImage = service.image_url;
  if (/^\/images\/[a-z0-9-]+\.webp$/.test(ownImage || '')) return ownImage;
  return `/images/${serviceArea(service).image}.webp`;
}

export function contactLink(subject, kind) {
  const params = new URLSearchParams({ [kind]: subject });
  return `/contacto?${params}`;
}
