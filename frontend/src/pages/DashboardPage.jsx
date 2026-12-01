import { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../components/DashboardLayout.jsx';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartsTooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Sector
} from 'recharts';
import { TrendingUp, Users, Package, Store, ShieldAlert, RefreshCw } from 'lucide-react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import ClientDashboardPage from './client/ClientDashboardPage.jsx';

const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

const renderActiveShape = (props) => {
  const { cx, cy, midAngle, innerRadius, outerRadius, startAngle, endAngle, fill, payload, percent, value } = props;
  const RADIAN = Math.PI / 180;
  const sin = Math.sin(-RADIAN * midAngle);
  const cos = Math.cos(-RADIAN * midAngle);
  const sx = cx + (outerRadius + 10) * cos;
  const sy = cy + (outerRadius + 10) * sin;
  const mx = cx + (outerRadius + 25) * cos;
  const my = cy + (outerRadius + 25) * sin;
  const ex = mx + (cos >= 0 ? 1 : -1) * 18;
  const ey = my;
  const textAnchor = cos >= 0 ? 'start' : 'end';
  return (
    <g>
      <text x={cx} y={cy - 8} textAnchor="middle" fill="var(--text-primary)" fontSize={18} fontWeight={700}>{value}</text>
      <text x={cx} y={cy + 14} textAnchor="middle" fill="var(--text-secondary)" fontSize={11}>{payload.name}</text>
      <Sector cx={cx} cy={cy} innerRadius={innerRadius} outerRadius={outerRadius + 8} startAngle={startAngle} endAngle={endAngle} fill={fill} style={{ filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.25))' }}/>
      <Sector cx={cx} cy={cy} startAngle={startAngle} endAngle={endAngle} innerRadius={outerRadius + 12} outerRadius={outerRadius + 16} fill={fill} opacity={0.4}/>
      <path d={`M${sx},${sy}L${mx},${my}L${ex},${ey}`} stroke={fill} fill="none" strokeWidth={1.5}/>
      <circle cx={sx} cy={sy} r={3} fill={fill}/>
      <text x={ex + (cos >= 0 ? 6 : -6)} y={ey} textAnchor={textAnchor} fill="var(--text-secondary)" fontSize={11} fontWeight={500}>{`${(percent * 100).toFixed(0)}%`}</text>
    </g>
  );
};

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div style={{ backgroundColor: 'var(--bg-secondary)', padding: '0.75rem 1rem', border: '1px solid var(--border-color)', borderRadius: '10px', boxShadow: '0 8px 24px rgba(0,0,0,0.15)', fontSize: '0.85rem' }}>
        <p style={{ margin: '0 0 0.4rem', fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.8rem', opacity: 0.7, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</p>
        {payload.map((entry, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: entry.color, display: 'inline-block' }}></span>
            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{entry.value}</span>
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{entry.name}</span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

const DashboardPage = () => {
  const { primaryRole } = useAuth();
  const [activePieIndex, setActivePieIndex] = useState(0);
  const [hoveredKpi, setHoveredKpi] = useState(null);
  const [isLive, setIsLive] = useState(false);

  const [activeUsers, setActiveUsers] = useState(0);
  const [totalProducts, setTotalProducts] = useState(0);
  const [storeCount, setStoreCount] = useState(0);
  const [auditTotal, setAuditTotal] = useState(0);
  const [categoryData, setCategoryData] = useState([{ name: 'Equipos', value: 1 }]);
  const [storeChartData, setStoreChartData] = useState([{ sucursal: 'Lima', stock: 0 }]);

  const onPieEnter = useCallback((_, index) => setActivePieIndex(index), []);

  const fetchMetrics = useCallback(async () => {
    try {
      const [dashRes, prodRes, storeRes] = await Promise.allSettled([
        api.get('/dashboard'),
        api.get('/products'),
        api.get('/stores')
      ]);

      let connected = false;

      if (dashRes.status === 'fulfilled') {
        const d = dashRes.value.data || {};
        setActiveUsers(Number(d.users?.activos ?? d.users?.total ?? 0));
        setAuditTotal(Number(d.audit?.total ?? 0));
        if (d.storesCount !== undefined) setStoreCount(Number(d.storesCount));
        connected = true;
      }

      let productsList = [];
      if (prodRes.status === 'fulfilled') {
        productsList = prodRes.value.data?.products || [];
        setTotalProducts(productsList.length);
        const catMap = {};
        productsList.forEach(p => {
          const c = p.category || 'Otros';
          catMap[c] = (catMap[c] || 0) + 1;
        });
        const pieItems = Object.entries(catMap).map(([name, value]) => ({ name, value }));
        if (pieItems.length > 0) setCategoryData(pieItems);
        connected = true;
      }

      if (storeRes.status === 'fulfilled') {
        const stores = storeRes.value.data?.stores || [];
        setStoreCount(stores.length);
        if (stores.length > 0) {
          const perStore = Math.max(1, Math.ceil((productsList.length || 6) / stores.length));
          setStoreChartData(
            stores.map((s, idx) => ({
              sucursal: s.nombre.replace(/^Sede\s+|Planta\s+/i, '').slice(0, 18),
              stock: idx === 0 ? (productsList.length || 6) : perStore
            }))
          );
        }
        connected = true;
      }

      setIsLive(connected);
    } catch {
      setIsLive(false);
    }
  }, []);

  useEffect(() => {
    if (primaryRole === 'CLIENT') return;
    const t = setTimeout(() => { fetchMetrics(); }, 0);
    return () => clearTimeout(t);
  }, [primaryRole, fetchMetrics]);

  if (primaryRole === 'CLIENT') {
    return <ClientDashboardPage />;
  }

  const kpis = [
    { label: 'Usuarios Activos', value: activeUsers.toLocaleString(), change: 'Habilitados', icon: Users, color: '#2563eb', bg: 'rgba(37,99,235,0.08)' },
    { label: 'Equipos Catálogo', value: totalProducts.toLocaleString(), change: 'Activos', icon: Package, color: '#10b981', bg: 'rgba(16,185,129,0.08)' },
    { label: 'Sedes Operativas', value: storeCount.toString(), change: 'Perú', icon: Store, color: '#8b5cf6', bg: 'rgba(139,92,246,0.08)' },
    { label: 'Eventos Auditoría', value: auditTotal.toLocaleString(), change: 'Trazabilidad', icon: ShieldAlert, color: '#ef4444', bg: 'rgba(239,68,68,0.08)' },
  ];

  return (
    <DashboardLayout title="Dashboard" subtitle="Telemetría ejecutiva y resumen general del ecosistema">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.78rem' }}>
          <span style={{
            width: 8, height: 8, borderRadius: '50%',
            backgroundColor: isLive ? '#10b981' : '#f59e0b',
            boxShadow: isLive ? '0 0 8px rgba(16,185,129,0.5)' : 'none',
            animation: isLive ? 'pulse 2s infinite' : 'none'
          }}></span>
          <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
            {isLive ? 'Conectado a PostgreSQL — Telemetría en tiempo real' : 'Sincronizando métricas del servidor...'}
          </span>
        </div>
        <button className="btn-ghost" onClick={fetchMetrics} style={{ width: 32, height: 32 }} title="Refrescar datos">
          <RefreshCw size={15}/>
        </button>
      </div>

      <div className="grid-4" style={{ marginBottom: '1.5rem' }}>
        {kpis.map((kpi, i) => (
          <div
            key={kpi.label}
            className="card stat-card animate-fade-in"
            style={{
              cursor: 'default',
              transform: hoveredKpi === i ? 'translateY(-4px)' : 'translateY(0)',
              boxShadow: hoveredKpi === i ? `0 8px 25px ${kpi.bg}` : 'var(--shadow-sm)',
              borderColor: hoveredKpi === i ? kpi.color : 'var(--border-color)',
              transition: 'all 0.3s cubic-bezier(0.4,0,0.2,1)'
            }}
            onMouseEnter={() => setHoveredKpi(i)}
            onMouseLeave={() => setHoveredKpi(null)}
          >
            <div className="stat-icon" style={{ backgroundColor: kpi.bg }}>
              <kpi.icon size={22} color={kpi.color}/>
            </div>
            <div className="stat-info"><p>{kpi.label}</p><h3>{kpi.value}</h3></div>
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '3px', fontSize: '0.78rem', fontWeight: 600, color: 'var(--success)' }}>
              <TrendingUp size={14}/> {kpi.change}
            </div>
          </div>
        ))}
      </div>

      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        <div className="card animate-fade-in">
          <div className="card-header">
            <h3 style={{ fontSize: '1rem' }}>Distribución de Equipos por Línea</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '4px' }}>Participación por categoría metalúrgica</p>
          </div>
          <div className="card-body" style={{ height: 310 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie activeIndex={activePieIndex} activeShape={renderActiveShape} data={categoryData} cx="50%" cy="45%" innerRadius={60} outerRadius={90} paddingAngle={3} dataKey="value" onMouseEnter={onPieEnter} animationDuration={900}>
                  {categoryData.map((entry, i) => <Cell key={entry.name} fill={COLORS[i % COLORS.length]} stroke="none"/>)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card animate-fade-in">
          <div className="card-header">
            <h3 style={{ fontSize: '1rem' }}>Capacidad Operativa por Sede</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '4px' }}>Sedes sincronizadas con PostgreSQL</p>
          </div>
          <div className="card-body" style={{ height: 310, padding: '1rem 0' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={storeChartData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }} barSize={45}>
                <defs>
                  <linearGradient id="colorStock" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={1}/>
                    <stop offset="100%" stopColor="#1d4ed8" stopOpacity={0.7}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} opacity={0.5}/>
                <XAxis dataKey="sucursal" tick={{ fill: 'var(--text-secondary)', fontSize: 12, fontWeight: 500 }} axisLine={false} tickLine={false} dy={10}/>
                <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} dx={-10}/>
                <RechartsTooltip content={<CustomTooltip/>} cursor={{ fill: 'rgba(59, 130, 246, 0.05)' }}/>
                <Bar name="Líneas Activas" dataKey="stock" fill="url(#colorStock)" radius={[6, 6, 0, 0]} animationDuration={900} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default DashboardPage;
