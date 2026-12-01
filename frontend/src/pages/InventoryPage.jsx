import { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../components/DashboardLayout.jsx';
import { Package, Plus, Edit2, Trash2, Tag } from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

function resolveProductThumb(product) {
  if (Array.isArray(product.image_urls) && product.image_urls.length > 0) {
    return product.image_urls[0];
  }
  const cat = (product.category || '').toLowerCase();
  if (cat.includes('filtro')) return '/images/filtro-prensa.webp';
  if (cat.includes('espesador')) return '/images/espesador-roytec.webp';
  if (cat.includes('bomba')) return '/images/bomba-pemo.webp';
  return '/images/centrifuga.webp';
}

const InventoryPage = () => {
  const { primaryRole } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    id: null,
    name: '',
    category: 'Filtros Prensa',
    short_description: '',
    origin: 'Italia',
    slug: ''
  });

  const fetchProducts = useCallback(async () => {
    try {
      const { data } = await api.get('/products');
      setProducts(data.products || []);
    } catch (err) {
      console.error('Error fetching products:', err);
      Swal.fire('Error', 'No se pudo cargar el inventario.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.get('/products')
      .then(({ data }) => { if (active) setProducts(data.products || []); })
      .catch(err => console.error('Error fetching products:', err))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const updated = { ...prev, [name]: value };
      if (name === 'name' && !prev.id) {
        updated.slug = value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      }
      return updated;
    });
  };

  const openModal = (product = null) => {
    if (product) {
      setFormData({
        id: product.id,
        name: product.name,
        category: product.category || 'Filtros Prensa',
        short_description: product.short_description || '',
        origin: product.origin || 'Italia',
        slug: product.slug || ''
      });
    } else {
      setFormData({ id: null, name: '', category: 'Filtros Prensa', short_description: '', origin: 'Italia', slug: '' });
    }
    setShowModal(true);
  };

  const closeModal = () => setShowModal(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: formData.name,
        category: formData.category,
        short_description: formData.short_description,
        origin: formData.origin,
        slug: formData.slug
      };
      if (formData.id) {
        await api.put(`/products/${formData.id}`, payload);
        Swal.fire('Éxito', 'Equipo actualizado correctamente en el catálogo público.', 'success');
      } else {
        await api.post('/products', payload);
        Swal.fire('Éxito', 'Equipo añadido al catálogo.', 'success');
      }
      closeModal();
      await fetchProducts();
    } catch (err) {
      Swal.fire('Error', err.response?.data?.error || 'No se pudo guardar el equipo.', 'error');
    }
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: '¿Eliminar equipo?',
      text: 'Esta acción lo retirará del catálogo público y del inventario.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#94a3b8',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    });

    if (result.isConfirmed) {
      try {
        await api.delete(`/products/${id}`);
        await fetchProducts();
        Swal.fire('Eliminado', 'El equipo ha sido eliminado.', 'success');
      } catch (err) {
        Swal.fire('Error', err.response?.data?.error || 'No se pudo eliminar el equipo.', 'error');
      }
    }
  };

  return (
    <DashboardLayout title="Inventario de Equipos" subtitle="Catálogo sincronizado con el portal público y el Ingeniero Virtual IA">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{products.length} equipos registrados</span>
        <button onClick={() => openModal()} className="btn btn-primary">
          <Plus size={18} /> Agregar Equipo
        </button>
      </div>

      <div className="card">
        <div style={{ overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center' }}>Cargando inventario...</div>
          ) : products.length === 0 ? (
            <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
              <Package size={48} style={{ opacity: 0.2, margin: '0 auto 1rem' }} />
              <p>No hay equipos en el inventario.</p>
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--border-color)', backgroundColor: 'var(--bg-primary)' }}>
                  <th style={{ padding: '1rem 1.5rem', textAlign: 'left', color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.82rem' }}>EQUIPO</th>
                  <th style={{ padding: '1rem 1.5rem', textAlign: 'left', color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.82rem' }}>CATEGORÍA</th>
                  <th style={{ padding: '1rem 1.5rem', textAlign: 'left', color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.82rem' }}>ORIGEN</th>
                  <th style={{ padding: '1rem 1.5rem', textAlign: 'left', color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.82rem' }}>DESCRIPCIÓN</th>
                  <th style={{ padding: '1rem 1.5rem', textAlign: 'right', color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.82rem' }}>ACCIONES</th>
                </tr>
              </thead>
              <tbody>
                {products.map(product => (
                  <tr key={product.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '1rem 1.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{ width: '50px', height: '50px', borderRadius: '8px', overflow: 'hidden', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', flexShrink: 0 }}>
                          <img src={resolveProductThumb(product)} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </div>
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{product.name}</span>
                      </div>
                    </td>
                    <td style={{ padding: '1rem 1.5rem' }}>
                      <span className="badge" style={{ backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)' }}>
                        <Tag size={12} /> {product.category || 'General'}
                      </span>
                    </td>
                    <td style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)' }}>{product.origin || 'Italia'}</td>
                    <td style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)', maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {product.short_description || 'Sin descripción'}
                    </td>
                    <td style={{ padding: '1rem 1.5rem', textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                        <button onClick={() => openModal(product)} className="btn-ghost" title="Editar" style={{ padding: '0.5rem', borderRadius: '8px' }}>
                          <Edit2 size={17} color="var(--accent-primary)" />
                        </button>
                        {primaryRole === 'SUPER_ADMIN' && (
                          <button onClick={() => handleDelete(product.id)} className="btn-ghost" title="Eliminar" style={{ padding: '0.5rem', borderRadius: '8px' }}>
                            <Trash2 size={17} color="var(--danger)" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {showModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
        }} onClick={closeModal}>
          <div className="card" style={{ width: '100%', maxWidth: '600px', margin: '1.5rem', maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div className="card-header" style={{ padding: '1.5rem 2rem' }}>
              <h3 style={{ fontSize: '1.25rem', color: 'var(--text-primary)' }}>
                {formData.id ? 'Editar Equipo' : 'Nuevo Equipo Industrial'}
              </h3>
            </div>
            <div className="card-body" style={{ padding: '2rem' }}>
              <form onSubmit={handleSubmit}>
                <div className="input-group">
                  <label className="input-label">Nombre del Equipo</label>
                  <input type="text" className="input-control" name="name" value={formData.name} onChange={handleInputChange} required placeholder="Ej. Filtro Prensa Automático FPA-1500" />
                </div>

                <div className="grid-2">
                  <div className="input-group">
                    <label className="input-label">Categoría</label>
                    <select className="input-control" name="category" value={formData.category} onChange={handleInputChange} required>
                      <option value="Filtros Prensa">Filtros Prensa</option>
                      <option value="Espesadores">Espesadores</option>
                      <option value="Decanters">Decanters</option>
                      <option value="Bombas">Bombas</option>
                      <option value="Repuestos">Repuestos y Telas</option>
                    </select>
                  </div>
                  <div className="input-group">
                    <label className="input-label">Origen (Fabricación)</label>
                    <input type="text" className="input-control" name="origin" value={formData.origin} onChange={handleInputChange} placeholder="Italia / Sudáfrica" />
                  </div>
                </div>

                <div className="input-group">
                  <label className="input-label">Identificador URL (Slug)</label>
                  <input type="text" className="input-control" name="slug" value={formData.slug} onChange={handleInputChange} required placeholder="filtro-prensa-fpa-1500" />
                </div>

                <div className="input-group">
                  <label className="input-label">Descripción Técnica</label>
                  <textarea className="input-control" name="short_description" value={formData.short_description} onChange={handleInputChange} rows="3" required placeholder="Capacidad, presión de trabajo y aplicación minera..."></textarea>
                </div>

                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                  <button type="button" onClick={closeModal} className="btn btn-ghost" style={{ padding: '0.65rem 1.4rem' }}>Cancelar</button>
                  <button type="submit" className="btn btn-primary" style={{ padding: '0.65rem 1.4rem' }}>{formData.id ? 'Guardar Cambios' : 'Registrar Equipo'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default InventoryPage;
