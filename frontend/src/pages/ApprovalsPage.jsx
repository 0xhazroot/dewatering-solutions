import { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../components/DashboardLayout.jsx';
import { CheckCircle, XCircle, Clock, Building, Mail, Phone, Shield } from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../services/api.js';

const ApprovalsPage = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchUsers = useCallback(async () => {
    try {
      const response = await api.get('/users');
      setUsers(response.data.users || []);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api.get('/users')
      .then(res => { if (active) setUsers(res.data.users || []); })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const handleApprove = async (id, name) => {
    const result = await Swal.fire({
      title: '¿Aprobar acceso corporativo B2B?',
      text: `Se habilitará el ingreso al Portal del Cliente para ${name}.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#10b981',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Sí, aprobar',
      cancelButtonText: 'Cancelar',
      background: 'var(--bg-primary)',
      color: 'var(--text-primary)'
    });
    if (!result.isConfirmed) return;

    try {
      await api.patch(`/users/${id}/toggle`, { is_active: true });
      await fetchUsers();
      Swal.fire({ title: 'Aprobado', text: 'El cliente ya cuenta con acceso activo.', icon: 'success', timer: 1800, showConfirmButton: false, background: 'var(--bg-primary)', color: 'var(--text-primary)' });
    } catch (err) {
      Swal.fire({ title: 'Error', text: err.response?.data?.error || 'Error al aprobar usuario.', icon: 'error' });
    }
  };

  const handleReject = async (id, name) => {
    const result = await Swal.fire({
      title: '¿Rechazar solicitud?',
      text: `Se eliminará la solicitud pendiente de ${name}.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Sí, rechazar',
      cancelButtonText: 'Cancelar',
      background: 'var(--bg-primary)',
      color: 'var(--text-primary)'
    });
    if (!result.isConfirmed) return;

    try {
      await api.delete(`/users/${id}`);
      await fetchUsers();
      Swal.fire({ title: 'Solicitud rechazada', text: 'El registro pendiente fue eliminado.', icon: 'success', timer: 1800, showConfirmButton: false });
    } catch (err) {
      Swal.fire({ title: 'Error', text: err.response?.data?.error || 'Error al rechazar usuario.', icon: 'error' });
    }
  };

  const pendingUsers = users.filter(u => !u.is_active && u.role === 'CLIENT');

  return (
    <DashboardLayout title="Aprobación de Clientes B2B" subtitle="Validación de solicitudes de acceso al Portal Corporativo Minero">
      <div style={{ marginBottom: '3rem' }}>
        <h3 style={{ fontSize: '1.2rem', marginBottom: '1rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Clock size={20} color="var(--accent-primary)" /> Solicitudes B2B Pendientes ({pendingUsers.length})
        </h3>

        {loading ? (
          <div className="card" style={{ padding: '3rem', textAlign: 'center' }}><p className="text-secondary">Cargando solicitudes...</p></div>
        ) : pendingUsers.length === 0 ? (
          <div className="card" style={{ padding: '3rem', textAlign: 'center', backgroundColor: 'rgba(16,185,129,0.05)', border: '1px dashed rgba(16,185,129,0.3)' }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(16,185,129,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem', color: 'var(--success)' }}>
              <CheckCircle size={24} />
            </div>
            <p className="text-secondary">No hay solicitudes pendientes de clientes mineros.</p>
          </div>
        ) : (
          <div className="grid-3">
            {pendingUsers.map(user => (
              <div key={user.id} className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', borderTop: '4px solid var(--accent-primary)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
                  <div style={{ width: 50, height: 50, borderRadius: '50%', background: 'var(--accent-gradient)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', fontWeight: 'bold' }}>
                    {user.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '1.08rem', color: 'var(--text-primary)' }}>{user.full_name || 'Sin Nombre'}</h4>
                    <span style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem', borderRadius: '100px', backgroundColor: 'rgba(245,158,11,0.1)', color: '#f59e0b', fontWeight: 600 }}>En Revisión B2B</span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.75rem', flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    <Building size={16} /> <strong>Empresa:</strong> {user.company || 'No especificada'}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    <Shield size={16} /> <strong>Cargo:</strong> {user.position || 'No especificado'}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    <Mail size={16} /> {user.email}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    <Phone size={16} /> {user.phone || 'No registrado'}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button onClick={() => handleApprove(user.id, user.full_name)} className="btn btn-primary" style={{ flex: 1, background: '#10b981' }}>
                    <CheckCircle size={16} /> Aprobar
                  </button>
                  <button onClick={() => handleReject(user.id, user.full_name)} className="btn-ghost" style={{ flex: 1, color: 'var(--danger)', border: '1px solid rgba(239,68,68,0.2)' }}>
                    <XCircle size={16} /> Rechazar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default ApprovalsPage;
