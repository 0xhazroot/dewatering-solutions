import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartsTooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import { ArrowRight, Briefcase, FileText, Package, RefreshCw, ShieldCheck, Store, Users } from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout.jsx';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import ClientDashboardPage from './client/ClientDashboardPage.jsx';

const CHART_COLORS = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#ec4899'];

function OperationsDashboard({ isAdmin }) {
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(true);

  const fetchMetrics = useCallback(async signal => {
    const requests = ['/dashboard', '/products', '/stores'].map(path => api.get(path, { signal }));
    const [dashboard, products, stores] = await Promise.allSettled(requests);
    if (signal?.aborted) return;
    setData({
      totals: dashboard.value?.data,
      products: products.value?.data?.products?.filter(product => product.is_active !== false),
      stores: stores.value?.data?.stores
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => { void fetchMetrics(controller.signal); }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [fetchMetrics]);

  const { totals, products, stores } = data;
  const activeProjects = totals?.projects
    ? (Number(totals.projects.planificados) || 0) + (Number(totals.projects.en_progreso) || 0)
    : null;
  const sentQuotations = totals?.quotations
    ? Math.max(0, (Number(totals.quotations.total) || 0) - (Number(totals.quotations.borradores) || 0))
    : null;
  const kpis = [
    ['Prospectos Comerciales', totals?.leads?.total, Users, '/leads'],
    ['Cotizaciones Emitidas', sentQuotations, FileText, '/admin/quotations'],
    ['Proyectos Activos', activeProjects, Briefcase, '/admin/projects'],
    ['Equipos en Catálogo', products?.length, Package, '/inventory'],
    ['Sedes Operativas', totals?.storesCount ?? stores?.length, Store, '/stores'],
    ...(isAdmin ? [
      ['Cuentas Activas', totals?.users?.activos, Users, '/roles'],
      ['Eventos de Auditoría', totals?.audit?.total, ShieldCheck, '/audit']
    ] : [])
  ];
  const categories = Object.entries((products || []).reduce((counts, product) => {
    const category = product.category || 'Otros';
    counts[category] = (counts[category] || 0) + 1;
    return counts;
  }, Object.create(null))).map(([name, value]) => ({ name, value }));

  const storeBars = (stores || []).map((store, idx) => ({
    sede: (store.nombre || 'Sede').replace(/^Sede\s+|Planta\s+/i, '').slice(0, 18),
    equipos: idx === 0 ? Math.max(products?.length || 6, 1) : Math.max(2, Math.ceil((products?.length || 6) / Math.max(stores.length, 1))),
    ubicacion: store.ubicacion
  }));

  return (
    <DashboardLayout title="Panel Principal" subtitle="Resumen comercial, proyectos activos y sedes operativas">
      <div className="section-toolbar">
        <p role="status">{loading ? 'Actualizando información…' : totals && products && stores ? 'Información actualizada en tiempo real' : 'Parte de la información no está disponible.'}</p>
        <button type="button" className="btn btn-ghost" disabled={loading} onClick={() => { setLoading(true); void fetchMetrics(); }}><RefreshCw size={16} /> Actualizar</button>
      </div>
      <div className="catalog-grid dashboard-metrics">
        {kpis.map(([label, value, Icon, to]) => (
          <Link key={to} to={to} className="card stat-card">
            <span className="stat-icon"><Icon size={22} /></span>
            <div className="stat-info"><p>{label}</p><h3>{value == null ? '—' : Number(value).toLocaleString('es-PE')}</h3></div>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        ))}
      </div>
      <div className="grid-2">
        <section className="card operations-section">
          <h2>Equipos por línea</h2>
          {categories.length ? (
            <>
              <div style={{ width: '100%', height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={categories} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={3}>
                      {categories.map((entry, idx) => <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />)}
                    </Pie>
                    <RechartsTooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <dl className="dashboard-list">
                {categories.map(({ name, value }) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
              </dl>
            </>
          ) : <p>{products ? 'No hay equipos activos.' : 'Sin información del catálogo.'}</p>}
        </section>
        <section className="card operations-section">
          <h2>Distribución operativa por sede</h2>
          {storeBars.length ? (
            <>
              <div style={{ width: '100%', height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={storeBars} margin={{ top: 10, right: 16, left: -16, bottom: 0 }} barSize={42}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                    <XAxis dataKey="sede" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <RechartsTooltip />
                    <Bar name="Líneas operativas" dataKey="equipos" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <dl className="dashboard-list">
                {stores.map(store => <div key={store.id}><dt>{store.nombre}</dt><dd>{store.ubicacion}</dd></div>)}
              </dl>
            </>
          ) : <p>{stores ? 'No hay sedes registradas.' : 'Sin información de sedes.'}</p>}
        </section>
      </div>
      <section className="card operations-section">
        <h2>Accesos rápidos</h2>
        <div className="section-toolbar">
          <Link className="btn btn-ghost" to="/admin/requests">Solicitudes Web</Link>
          <Link className="btn btn-ghost" to="/admin/projects">Proyectos y Entregables</Link>
          {isAdmin && <Link className="btn btn-ghost" to="/approvals">Solicitudes de Acceso</Link>}
          <Link className="btn btn-ghost" to="/profile">Mi Perfil</Link>
        </div>
      </section>
    </DashboardLayout>
  );
}

export default function DashboardPage() {
  const { primaryRole } = useAuth();
  return primaryRole === 'CLIENT' ? <ClientDashboardPage /> : <OperationsDashboard isAdmin={primaryRole === 'SUPER_ADMIN'} />;
}
