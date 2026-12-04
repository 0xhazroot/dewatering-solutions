import { useState, useEffect } from 'react';
import { ROLE_LABELS } from '../context/roleLabels.js';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../services/api.js';
import DashboardLayout from '../components/DashboardLayout.jsx';

const ProfilePage = () => {
  const { user, refreshProfile } = useAuth();

  const [mfaSetupInProgress, setMfaSetupInProgress] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState(null);
  const [mfaToken, setMfaToken] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [profileData, setProfileData] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ full_name: '', phone: '', company: '', position: '', backup_email: '', avatar_url: '' });
  const [isSaving, setIsSaving] = useState(false);

  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [isChangingPwd, setIsChangingPwd] = useState(false);

  useEffect(() => {
    let active = true;
    api.get('/auth/profile')
      .then(response => {
        if (!active) return;
        const u = response.data.user;
        setProfileData(u);
        setEditForm({
          full_name: u.full_name || '',
          phone: u.phone || '',
          company: u.company || '',
          position: u.position || '',
          backup_email: u.backup_email || '',
          avatar_url: u.avatar_url || ''
        });
      })
      .catch(err => console.error('Error fetching profile', err));
    return () => { active = false; };
  }, []);

  const isMfaActive = Boolean(profileData?.mfa_enabled ?? user?.mfa_enabled);

  const initiateMfaSetup = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await api.post('/auth/mfa/setup');
      setQrCodeUrl(response.data.qrCode);
      setMfaSetupInProgress(true);
    } catch (err) {
      setError(err.response?.data?.error || 'Error al solicitar configuración MFA');
    } finally {
      setIsLoading(false);
    }
  };

  const verifyAndEnableMfa = async (e) => {
    e.preventDefault();
    if (!mfaToken || mfaToken.length !== 6) {
      setError('El código debe tener 6 dígitos numéricos.');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const response = await api.post('/auth/mfa/enable', { token: mfaToken });
      setSuccess(response.data.message);
      setMfaSetupInProgress(false);
      setMfaToken('');
      setProfileData(prev => ({ ...prev, mfa_enabled: true }));
      await refreshProfile();
    } catch (err) {
      setError(err.response?.data?.error || 'Código incorrecto. Intente nuevamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisableMfa = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await api.post('/auth/mfa/disable');
      setSuccess(response.data.message || 'MFA desactivado.');
      setProfileData(prev => ({ ...prev, mfa_enabled: false }));
      setMfaSetupInProgress(false);
      await refreshProfile();
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo desactivar MFA.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      const response = await api.put('/auth/profile', editForm);
      setProfileData(response.data.user);
      setSuccess('Perfil actualizado correctamente.');
      setIsEditing(false);
      await refreshProfile();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Error al actualizar perfil');
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setIsChangingPwd(true);
    setError(null);
    try {
      const res = await api.post('/auth/change-password', pwdForm);
      setSuccess(res.data.message || 'Contraseña actualizada correctamente.');
      setPwdForm({ currentPassword: '', newPassword: '' });
      setTimeout(() => setSuccess(null), 3500);
    } catch (err) {
      setError(err.response?.data?.error || 'Error al actualizar la contraseña.');
    } finally {
      setIsChangingPwd(false);
    }
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 4 * 1024 * 1024) {
        setError('La imagen no debe superar 4 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setEditForm(prev => ({ ...prev, avatar_url: reader.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  if (!user || !profileData) {
    return (
      <DashboardLayout title="Mi Perfil" subtitle="Configuración de cuenta y seguridad">
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '50vh' }}>
          <div style={{
            width: 48, height: 48, borderRadius: '50%', border: '4px solid var(--border-color)',
            borderTopColor: 'var(--accent-primary)', animation: 'spin 1s linear infinite'
          }} />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Mi Perfil" subtitle="Configuración de identidad corporativa, contraseña y MFA (2FA)">
      <div style={{ maxWidth: '960px', margin: '0 auto', animation: 'fadeIn 0.4s ease-out' }}>
        {error && (
          <div style={{ background: 'rgba(239,68,68,0.1)', borderLeft: '4px solid var(--danger)', padding: '1rem', color: 'var(--danger)', fontSize: '0.85rem', borderRadius: '8px', marginBottom: '1.25rem', fontWeight: 500 }}>
            {error}
          </div>
        )}

        {success && (
          <div style={{ background: 'rgba(16,185,129,0.1)', borderLeft: '4px solid var(--success)', padding: '1rem', color: 'var(--success)', fontSize: '0.85rem', borderRadius: '8px', marginBottom: '1.25rem', fontWeight: 500 }}>
            {success}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
          <div className="card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
              {!isEditing ? (
                <button onClick={() => setIsEditing(true)} className="btn-outline" style={{ padding: '0.4rem 0.8rem', fontSize: '0.82rem' }}>
                  Editar Perfil
                </button>
              ) : (
                <button
                  onClick={() => {
                    setIsEditing(false);
                    setEditForm({
                      full_name: profileData.full_name || '',
                      phone: profileData.phone || '',
                      company: profileData.company || '',
                      position: profileData.position || '',
                      backup_email: profileData.backup_email || '',
                      avatar_url: profileData.avatar_url || ''
                    });
                  }}
                  className="btn-ghost"
                  style={{ color: 'var(--danger)', fontSize: '0.82rem', padding: '0.4rem 0.8rem' }}
                >
                  Cancelar
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
              <div style={{ position: 'relative', marginBottom: '1.25rem' }}>
                <div style={{
                  width: '96px', height: '96px', borderRadius: '50%', background: 'var(--accent-gradient)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white',
                  fontSize: '2.2rem', fontWeight: 'bold', boxShadow: 'var(--shadow-glow)', overflow: 'hidden'
                }}>
                  {(isEditing ? editForm.avatar_url : profileData.avatar_url) ? (
                    <img src={isEditing ? editForm.avatar_url : profileData.avatar_url} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    profileData.full_name ? profileData.full_name.charAt(0).toUpperCase() : 'U'
                  )}
                </div>

                {isEditing && (
                  <label style={{
                    position: 'absolute', bottom: '0', right: '0', background: 'white',
                    width: '32px', height: '32px', borderRadius: '50%', display: 'flex',
                    alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                    boxShadow: '0 2px 5px rgba(0,0,0,0.2)', border: '1px solid var(--border-color)'
                  }}>
                    📷
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} style={{ display: 'none' }} />
                  </label>
                )}
              </div>

              {!isEditing ? (
                <>
                  <h2 style={{ fontSize: '1.25rem', color: 'var(--text-primary)', marginBottom: '0.2rem', textAlign: 'center' }}>
                    {profileData.full_name}
                  </h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: '1rem' }}>{profileData.email}</p>
                  <div style={{ marginBottom: '1.5rem' }}>
                    <span className="badge badge-success">{ROLE_LABELS[profileData.role] || 'Sin rol'}</span>
                  </div>

                  <div style={{ width: '100%', borderTop: '1px solid var(--border-color)', paddingTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', textAlign: 'left' }}>
                    <div>
                      <p style={{ fontSize: '0.73rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Teléfono</p>
                      <p style={{ fontSize: '0.92rem', color: 'var(--text-primary)', fontWeight: 500 }}>{profileData.phone || 'No registrado'}</p>
                    </div>
                    <div>
                      <p style={{ fontSize: '0.73rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Empresa</p>
                      <p style={{ fontSize: '0.92rem', color: 'var(--text-primary)', fontWeight: 500 }}>{profileData.company || 'No registrado'}</p>
                    </div>
                    <div>
                      <p style={{ fontSize: '0.73rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Cargo</p>
                      <p style={{ fontSize: '0.92rem', color: 'var(--text-primary)', fontWeight: 500 }}>{profileData.position || 'No registrado'}</p>
                    </div>
                    <div>
                      <p style={{ fontSize: '0.73rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Correo de Respaldo</p>
                      <p style={{ fontSize: '0.92rem', color: 'var(--accent-primary)', fontWeight: 600 }}>{profileData.backup_email || 'No configurado'}</p>
                    </div>
                  </div>
                </>
              ) : (
                <form onSubmit={handleUpdateProfile} style={{ width: '100%', textAlign: 'left' }}>
                  <div className="input-group"><label className="input-label">Nombre Completo</label><input className="input-control" value={editForm.full_name} onChange={e => setEditForm({ ...editForm, full_name: e.target.value })} required /></div>
                  <div className="input-group"><label className="input-label">Teléfono</label><input type="tel" className="input-control" value={editForm.phone} onChange={e => setEditForm({ ...editForm, phone: e.target.value })} /></div>
                  <div className="input-group"><label className="input-label">Empresa</label><input className="input-control" value={editForm.company} onChange={e => setEditForm({ ...editForm, company: e.target.value })} /></div>
                  <div className="input-group"><label className="input-label">Cargo / Puesto</label><input className="input-control" value={editForm.position} onChange={e => setEditForm({ ...editForm, position: e.target.value })} /></div>
                  <div className="input-group"><label className="input-label">Correo de Respaldo</label><input type="email" className="input-control" value={editForm.backup_email} onChange={e => setEditForm({ ...editForm, backup_email: e.target.value })} /></div>
                  <button type="submit" disabled={isSaving} className="btn btn-primary w-full">
                    {isSaving ? 'Guardando...' : 'Guardar Cambios'}
                  </button>
                </form>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div className="card" style={{ padding: '2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                <div>
                  <h3 style={{ fontSize: '1.15rem', color: 'var(--text-primary)', marginBottom: '0.35rem' }}>Autenticación Multifactor (MFA / TOTP)</h3>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    Compatible con Google Authenticator y Microsoft Authenticator bajo RFC 6238.
                  </p>
                </div>
                <span className={isMfaActive ? 'badge badge-success' : 'badge badge-danger'}>
                  {isMfaActive ? 'Activado' : 'Inactivo'}
                </span>
              </div>

              {!isMfaActive && !mfaSetupInProgress && (
                <button onClick={initiateMfaSetup} disabled={isLoading} className="btn btn-primary">
                  {isLoading ? 'Generando secreto...' : 'Configurar Google Authenticator'}
                </button>
              )}

              {mfaSetupInProgress && qrCodeUrl && (
                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1.25rem', marginTop: '1rem' }}>
                  <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ background: 'white', padding: '0.75rem', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                      <img src={qrCodeUrl} alt="QR Code MFA" style={{ width: '140px', height: '140px', display: 'block' }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                        Escanee el código QR en su app autenticadora e ingrese el código de 6 dígitos:
                      </p>
                      <form onSubmit={verifyAndEnableMfa} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <input
                          type="text"
                          value={mfaToken}
                          onChange={(e) => setMfaToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          className="input-control"
                          maxLength="6"
                          required
                          style={{ maxWidth: '140px', textAlign: 'center', fontSize: '1.1rem', letterSpacing: '4px', fontWeight: 'bold' }}
                        />
                        <button type="submit" disabled={isLoading || mfaToken.length !== 6} className="btn btn-primary">
                          {isLoading ? 'Verificando...' : 'Activar 2FA'}
                        </button>
                      </form>
                    </div>
                  </div>
                </div>
              )}

              {isMfaActive && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginTop: '0.75rem' }}>
                  <span style={{ fontSize: '0.85rem', color: 'var(--success)', fontWeight: 600 }}>
                    Su cuenta está protegida con verificación en dos pasos.
                  </span>
                  <button onClick={handleDisableMfa} disabled={isLoading} className="btn-outline" style={{ color: 'var(--danger)', borderColor: 'rgba(239,68,68,0.3)' }}>
                    Desactivar MFA
                  </button>
                </div>
              )}
            </div>

            <div className="card" style={{ padding: '2rem' }}>
              <h3 style={{ fontSize: '1.15rem', color: 'var(--text-primary)', marginBottom: '0.35rem' }}>Actualizar Contraseña</h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
                Mínimo 8 caracteres, una mayúscula, un número y un carácter especial.
              </p>
              <form onSubmit={handleChangePassword}>
                <div className="input-group">
                  <label className="input-label">Contraseña Actual</label>
                  <input
                    type="password"
                    className="input-control"
                    required
                    value={pwdForm.currentPassword}
                    onChange={e => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Nueva Contraseña</label>
                  <input
                    type="password"
                    className="input-control"
                    required
                    value={pwdForm.newPassword}
                    onChange={e => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                  />
                </div>
                <button type="submit" disabled={isChangingPwd} className="btn btn-primary">
                  {isChangingPwd ? 'Actualizando...' : 'Cambiar Contraseña'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default ProfilePage;
