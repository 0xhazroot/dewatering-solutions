import { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../services/api.js';
import DewateringMascot from '../components/DewateringMascot.jsx';

const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const rememberedEmail = localStorage.getItem('dewatering_remember_email') || '';
  const [email, setEmail] = useState(location.state?.email || rememberedEmail);
  const [password, setPassword] = useState(location.state?.password || '');
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedEmail));
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [isPasswordFocused, setIsPasswordFocused] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();

    setIsLoading(true);
    setErrorMsg('');
    try {
      if (rememberMe) {
        localStorage.setItem('dewatering_remember_email', email);
      } else {
        localStorage.removeItem('dewatering_remember_email');
      }

      const response = await api.post('/auth/login', { email, password });
      if (response.data.mfaRequired) {
        navigate('/mfa', {
          state: {
            email: response.data.email,
            userId: response.data.userId,
            mfaToken: response.data.mfaToken
          }
        });
        return;
      }
      login(response.data.token, response.data.user);
      navigate('/dashboard');
    } catch (err) {
      if (err.response && err.response.data) {
        setErrorMsg(err.response.data.error || 'Credenciales inválidas');
      } else {
        setErrorMsg('Error de red al conectar con el servidor.');
      }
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
            Soluciones<br/>Sólido-Líquido<br/>Especializadas.
          </h1>
          <p style={{ fontSize: '1.1rem', opacity: 0.85, lineHeight: 1.7, maxWidth: '430px' }}>
            Ingeniería peruana especializada en filtración, espesamiento y deshidratación de relaves bajo certificación internacional ISO 9001:2015.
          </p>
        </div>

        <div style={{ position: 'absolute', top: '-15%', right: '-15%', width: '500px', height: '500px', background: 'radial-gradient(circle, rgba(255,255,255,0.06) 0%, transparent 70%)', borderRadius: '50%' }}></div>
        <div style={{ position: 'absolute', bottom: '-20%', left: '-10%', width: '400px', height: '400px', background: 'radial-gradient(circle, rgba(255,255,255,0.04) 0%, transparent 70%)', borderRadius: '50%' }}></div>
        <div style={{ position: 'absolute', bottom: '3rem', left: '5rem', fontSize: '0.85rem', opacity: 0.5 }}>
          © {new Date().getFullYear()} Dewatering Solutions S.A.C.
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '2.5rem', backgroundColor: 'var(--bg-primary)' }}>
        <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: '1.5rem' }}>
          <Link to="/" className="btn-ghost text-secondary" style={{ gap: '0.5rem', fontWeight: 600, padding: '0.5rem 1rem', borderRadius: '12px', fontSize: '0.9rem' }}>
            ← Volver a la Web
          </Link>
        </div>

        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card animate-fade-in" style={{ width: '100%', maxWidth: '430px', padding: '3rem', borderRadius: '28px', position: 'relative' }}>
            <DewateringMascot
              isPasswordFocused={isPasswordFocused}
              hasError={!!errorMsg}
              mouseX={mousePos.x}
              mouseY={mousePos.y}
            />

            <div style={{ marginBottom: '2rem', textAlign: 'center' }}>
              <h2 style={{ fontSize: '1.65rem', marginBottom: '0.5rem', color: 'var(--text-primary)' }}>Bienvenido</h2>
              <p className="text-secondary" style={{ fontSize: '0.9rem' }}>Ingrese sus credenciales corporativas</p>
            </div>

            {errorMsg && (
              <div style={{ background: 'rgba(239,68,68,0.08)', color: 'var(--danger)', padding: '0.85rem 1rem', borderRadius: '14px', marginBottom: '1.5rem', fontSize: '0.85rem', border: '1px solid rgba(239,68,68,0.15)', fontWeight: 500 }}>
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleLogin}>
              <div className="input-group">
                <label className="input-label">Correo Electrónico</label>
                <input
                  type="email"
                  className="input-control"
                  placeholder="usuario@dewatering.com"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  style={{ borderRadius: '14px', padding: '0.8rem 1.1rem' }}
                />
              </div>
              <div className="input-group">
                <label className="input-label">Contraseña</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="input-control"
                    placeholder="••••••••"
                    required
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    onFocus={() => setIsPasswordFocused(true)}
                    onBlur={() => setIsPasswordFocused(false)}
                    style={{ borderRadius: '14px', padding: '0.8rem 1.1rem', paddingRight: '2.5rem' }}
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={e => setRememberMe(e.target.checked)}
                    style={{ accentColor: 'var(--accent-primary)', width: 16, height: 16 }}
                  />
                  Recordar correo
                </label>
                <button type="button" onClick={() => navigate('/forgot-password')} style={{ color: 'var(--accent-primary)', fontSize: '0.82rem', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                  ¿Olvidó su contraseña?
                </button>
              </div>

              <button type="submit" className="btn btn-primary w-full" disabled={isLoading} style={{ padding: '0.85rem', fontSize: '0.92rem', borderRadius: '14px' }}>
                {isLoading ? 'Autenticando...' : 'Iniciar Sesión'}
              </button>
            </form>

            <div style={{ marginTop: '1.75rem', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              ¿Aún no es cliente?{' '}
              <Link to="/register" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>Solicitar cuenta de cliente</Link>
            </div>
          </div>
        </div>
      </div>

      <style>{`@media (max-width: 900px) { .branding-panel { display: none !important; } }`}</style>
    </div>
  );
};

export default LoginPage;
