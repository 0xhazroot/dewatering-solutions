import { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../components/DashboardLayout.jsx';
import { Plus, Pencil, Trash2, MapPin, X, Store, Phone, Clock } from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

const StoresPage = () => {
  const { primaryRole } = useAuth();
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingStore, setEditingStore] = useState(null);
  const [form, setForm] = useState({ nombre: '', ubicacion: '', telefono: '+51 956 710 062', horario: 'Lun - Vie: 08:30 - 18:00', image_url: '/images/sucursal-lima.webp' });
  const [error, setError] = useState('');

  const fetchStores = useCallback(async () => {
    try {
      const res = await api.get('/stores');
      setStores(res.data?.stores || []);
    } catch {
      setStores([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.get('/stores')
      .then(res => { if (active) setStores(res.data?.stores || []); })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const openCreate = () => {
    setEditingStore(null);
    setForm({ nombre: '', ubicacion: '', telefono: '+51 956 710 062', horario: 'Lun - Vie: 08:30 - 18:00', image_url: '/images/sucursal-lima.webp' });
    setError('');
    setShowModal(true);
  };

  const openEdit = (s) => {
    setEditingStore(s);
    setForm({
      nombre: s.nombre || '',
      ubicacion: s.ubicacion || '',
      telefono: s.telefono || '+51 956 710 062',
      horario: s.horario || 'Lun - Vie: 08:30 - 18:00',
      image_url: s.image_url || '/images/sucursal-lima.webp'
    });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingStore) {
        await api.put(`/stores/${editingStore.id}`, form);
      } else {
        await api.post('/stores', form);
      }
      setShowModal(false);
      await fetchStores();
      Swal.fire({ title: 'Guardado', text: 'Los datos de la sede se guardaron correctamente.', icon: 'success', timer: 1500, showConfirmButton: false });
    } catch (err) {
      setError(err.response?.data?.error || 'Error al guardar la sucursal.');
    }
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: '¿Eliminar sucursal?',
      text: 'Se eliminará permanentemente de la base de datos.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    });
    if (!result.isConfirmed) return;

    try {
      await api.delete(`/stores/${id}`);
      await fetchStores();
      Swal.fire({ title: 'Eliminado', text: 'La sucursal ha sido eliminada.', icon: 'success', timer: 1500, showConfirmButton: false });
    } catch (err) {
      Swal.fire({ title: 'Error', text: err.response?.data?.error || 'No se pudo eliminar', icon: 'error' });
    }
  };

  return (
    <DashboardLayout title="Sucursales y Plantas" subtitle="Gestión de sedes corporativas, laboratorios y bases operativas">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          <Store size={16} color="var(--accent-primary)" />
          <span>{stores.length} sede{stores.length !== 1 ? 's' : ''} activa{stores.length !== 1 ? 's' : ''}</span>
        </div>
        <button className="btn btn-primary" onClick={openCreate}><Plus size={18}/> Nueva Sede</button>
      </div>

      <div className="grid-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
        {loading ? (
          <div className="card" style={{ padding: '3rem', textAlign: 'center', gridColumn: '1/-1' }}><p className="text-secondary">Cargando sedes...</p></div>
        ) : stores.length === 0 ? (
          <div className="card" style={{ padding: '3rem', textAlign: 'center', gridColumn: '1/-1' }}><p className="text-secondary">No hay sucursales registradas.</p></div>
        ) : stores.map(s => (
          <div key={s.id} className="card hover-float" style={{ padding: '1.5rem' }}>
            <div style={{ width: '100%', height: '150px', backgroundColor: 'var(--bg-primary)', borderRadius: '12px', marginBottom: '1.25rem', overflow: 'hidden', position: 'relative' }}>
              {s.image_url && (
                <img src={s.image_url} alt={s.nombre} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.7rem' }}>
                <MapPin size={19} color="#8b5cf6" style={{ flexShrink: 0, marginTop: '2px' }}/>
                <div>
                  <h4 style={{ fontSize: '1.02rem', color: 'var(--text-primary)', margin: 0, fontWeight: 700 }}>{s.nombre}</h4>
                  <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', marginTop: '4px', lineHeight: 1.4 }}>{s.ubicacion}</p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.25rem', flexShrink: 0 }}>
                <button className="btn-ghost" onClick={() => openEdit(s)} style={{ width: 30, height: 30 }} title="Editar"><Pencil size={14}/></button>
                {primaryRole === 'SUPER_ADMIN' && (
                  <button className="btn-ghost" onClick={() => handleDelete(s.id)} style={{ width: 30, height: 30, color: 'var(--danger)' }} title="Eliminar"><Trash2 size={14}/></button>
                )}
              </div>
            </div>

            <div style={{ marginTop: '1rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              {s.telefono && <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Phone size={13} color="var(--accent-primary)" /> {s.telefono}</span>}
              {s.horario && <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Clock size={13} color="var(--accent-primary)" /> {s.horario}</span>}
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200, padding: '1rem' }} onClick={() => setShowModal(false)}>
          <div className="card animate-fade-in" style={{ width: '100%', maxWidth: '460px', padding: '2rem' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h3 style={{ color: 'var(--text-primary)' }}>{editingStore ? 'Editar Sede' : 'Nueva Sede'}</h3>
              <button className="btn-ghost" onClick={() => setShowModal(false)} style={{ width: 32, height: 32 }}><X size={18}/></button>
            </div>
            {error && <div style={{ backgroundColor: 'rgba(239,68,68,0.1)', color: 'var(--danger)', padding: '0.6rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.85rem' }}>{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="input-group"><label className="input-label">Nombre de la Sede *</label><input className="input-control" required value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })}/></div>
              <div className="input-group"><label className="input-label">Dirección / Ubicación *</label><input className="input-control" required placeholder="Ej: Av. Javier Prado Este 492, San Isidro" value={form.ubicacion} onChange={e => setForm({ ...form, ubicacion: e.target.value })}/></div>
              <div className="input-group"><label className="input-label">Teléfono de Contacto</label><input className="input-control" value={form.telefono} onChange={e => setForm({ ...form, telefono: e.target.value })}/></div>
              <div className="input-group"><label className="input-label">Horario de Atención</label><input className="input-control" value={form.horario} onChange={e => setForm({ ...form, horario: e.target.value })}/></div>
              <div className="input-group">
                <label className="input-label">Imagen Referencial</label>
                <select className="input-control" value={form.image_url} onChange={e => setForm({ ...form, image_url: e.target.value })}>
                  <option value="/images/sucursal-lima.webp">Sede Corporativa Lima</option>
                  <option value="/images/sucursal-callao.webp">Planta Industrial Callao</option>
                  <option value="/images/laboratorio.webp">Laboratorio Metalúrgico</option>
                </select>
              </div>
              <button type="submit" className="btn btn-primary w-full" style={{ marginTop: '0.5rem' }}>{editingStore ? 'Guardar Cambios' : 'Registrar Sede'}</button>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default StoresPage;
