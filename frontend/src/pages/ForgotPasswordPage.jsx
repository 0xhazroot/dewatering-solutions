import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api.js';

const ForgotPasswordPage = () => {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [recoveryOptions, setRecoveryOptions] = useState(null);

  const handleCheckEmail = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);
    try {
      const response = await api.post('/auth/check-recovery', { email });
      setRecoveryOptions(response.data);
      setStep(2);
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Error al verificar el correo.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestSupport = async (method) => {
    setErrorMsg('');
    setIsLoading(true);
    try {
      const res = await api.post('/auth/request-recovery', { email, method });
      setSuccessMsg(
        method === 'BACKUP_EMAIL' && recoveryOptions?.masked_backup
          ? `Solicitud registrada para validación hacia su correo de respaldo (${recoveryOptions.masked_backup}).`
          : res.data?.message || 'Se ha generado un ticket de restablecimiento en el panel administrativo.'
      );
      setStep(3);
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'No se pudo procesar la solicitud.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleMfaReset = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);
    try {
      const res = await api.post('/auth/reset-password-mfa', { email, totpCode, newPassword });
      setSuccessMsg(res.data?.message || 'Contraseña restablecida con éxito.');
      setStep(3);
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Código MFA o contraseña inválidos.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <div className="branding-panel" style={{
        flex: 1.3,
        background: 'linear-gradient(160deg, #1a365d 0%, #2563eb 60%, #1e40af 100%)',
        display: 'flex', flexDirection: 'column', justifyContent: 'center',
        padding: '5rem', color: 'white', position: 'relative', overflow: 'hidden'
      }}>
        <div style={{ position: 'relative', zIndex: 10, maxWidth: '550px' }}>
          <div style={{ marginBottom: '2rem', display: 'flex', alignItems: 'center' }}>
            <img className="logo-dark-bg" src="/logodewatering.png" alt="Dewatering Solutions" style={{ height: '180px', width: 'auto', objectFit: 'contain', transform: 'scale(1.3)', transformOrigin: 'left center' }} />
          </div>
          <h1 style={{ fontSize: '3.2rem', fontWeight: 800, marginBottom: '1.5rem', lineHeight: 1.08, letterSpacing: '-0.03em' }}>
            Recuperación<br />de Acceso.
          </h1>
          <p style={{ fontSize: '1.1rem', opacity: 0.85, lineHeight: 1.7, maxWidth: '420px' }}>
            Restablezca sus credenciales corporativas mediante verificación MFA (TOTP) o soporte auditado.
          </p>
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '2.5rem', backgroundColor: 'var(--bg-primary)' }}>
        <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: '1.5rem' }}>
          <Link to="/login" className="btn-ghost text-secondary" style={{ gap: '0.5rem', fontWeight: 600, padding: '0.5rem 1rem', borderRadius: '12px', fontSize: '0.9rem' }}>
            ← Volver al Login
          </Link>
        </div>

        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card animate-fade-in" style={{ width: '100%', maxWidth: '450px', padding: '3rem', borderRadius: '28px' }}>
            <div style={{ marginBottom: '2rem', textAlign: 'center' }}>
              <h2 style={{ fontSize: '1.65rem', marginBottom: '0.5rem', color: 'var(--text-primary)' }}>
                Recuperar Contraseña
              </h2>
              <p className="text-secondary" style={{ fontSize: '0.9rem' }}>
                {step === 1 ? 'Ingrese su correo corporativo' : step === 2 ? 'Seleccione un método de verificación' : step === 'mfa' ? 'Ingrese su código Authenticator' : 'Solicitud Completada'}
              </p>
            </div>

            {errorMsg && (
              <div style={{ background: 'rgba(239,68,68,0.08)', color: 'var(--danger)', padding: '0.85rem 1rem', borderRadius: '14px', marginBottom: '1.5rem', fontSize: '0.85rem', border: '1px solid rgba(239,68,68,0.15)', fontWeight: 500 }}>
                {errorMsg}
              </div>
            )}

            {successMsg && (
              <div style={{ background: 'rgba(16,185,129,0.08)', color: 'var(--success)', padding: '1rem', borderRadius: '14px', marginBottom: '1.5rem', fontSize: '0.9rem', border: '1px solid rgba(16,185,129,0.15)', fontWeight: 500, lineHeight: 1.5 }}>
                {successMsg}
              </div>
            )}

            {step === 1 && (
              <form onSubmit={handleCheckEmail}>
                <div className="input-group">
                  <label className="input-label">Correo Electrónico Corporativo</label>
                  <input
                    type="email"
                    className="input-control"
                    placeholder="usuario@empresa.com"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    style={{ borderRadius: '14px', padding: '0.8rem 1.1rem' }}
                  />
                </div>
                <button type="submit" className="btn btn-primary w-full" disabled={isLoading} style={{ padding: '0.85rem', borderRadius: '14px', marginTop: '0.5rem' }}>
                  {isLoading ? 'Verificando...' : 'Continuar'}
                </button>
              </form>
            )}

            {step === 2 && recoveryOptions && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {recoveryOptions.has_mfa && (
                  <button onClick={() => setStep('mfa')} className="btn-ghost" style={{ padding: '1.15rem', borderRadius: '14px', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', background: 'var(--bg-secondary)' }}>
                    <strong style={{ color: 'var(--accent-primary)', marginBottom: 4 }}>🔐 Restablecer con Google Authenticator (MFA)</strong>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Cambio inmediato validando su código TOTP de 6 dígitos.</span>
                  </button>
                )}

                {recoveryOptions.has_backup && (
                  <button onClick={() => handleRequestSupport('BACKUP_EMAIL')} disabled={isLoading} className="btn-ghost" style={{ padding: '1.15rem', borderRadius: '14px', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', background: 'var(--bg-secondary)' }}>
                    <strong style={{ color: 'var(--text-primary)', marginBottom: 4 }}>📧 Solicitar validación al Correo de Respaldo</strong>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Registrado en: <strong>{recoveryOptions.masked_backup}</strong></span>
                  </button>
                )}

                <button onClick={() => handleRequestSupport('ADMIN_TICKET')} disabled={isLoading} className="btn-ghost" style={{ padding: '1.15rem', borderRadius: '14px', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', background: 'var(--bg-secondary)' }}>
                  <strong style={{ color: 'var(--text-primary)', marginBottom: 4 }}>🛠️ Generar Ticket en Mesa de Ayuda TI</strong>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Notifica directamente al panel de administración CRM.</span>
                </button>
              </div>
            )}

            {step === 'mfa' && (
              <form onSubmit={handleMfaReset}>
                <div className="input-group">
                  <label className="input-label">Código Authenticator (6 dígitos)</label>
                  <input
                    type="text"
                    maxLength={6}
                    required
                    className="input-control"
                    placeholder="000000"
                    value={totpCode}
                    onChange={e => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Nueva Contraseña Segura</label>
                  <input
                    type="password"
                    required
                    className="input-control"
                    placeholder="Mín. 8 caracteres, 1 mayúscula, 1 número y 1 símbolo"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                  />
                </div>
                <button type="submit" disabled={isLoading} className="btn btn-primary w-full" style={{ padding: '0.85rem', borderRadius: '14px' }}>
                  {isLoading ? 'Restableciendo...' : 'Confirmar Nueva Contraseña'}
                </button>
              </form>
            )}

            {step === 3 && (
              <Link to="/login" className="btn btn-primary w-full" style={{ padding: '0.85rem', borderRadius: '14px', textAlign: 'center', display: 'block' }}>
                Volver al Inicio de Sesión
              </Link>
            )}
          </div>
        </div>
      </div>

      <style>{`@media (max-width: 900px) { .branding-panel { display: none !important; } }`}</style>
    </div>
  );
};

export default ForgotPasswordPage;
