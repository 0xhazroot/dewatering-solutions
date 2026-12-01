/* eslint-disable react-refresh/only-export-components */
import { createContext, useState, useContext, useEffect, useCallback } from 'react';
import api from '../services/api.js';

const AuthContext = createContext(null);

const decodeJWT = (token) => {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
};

const isTokenExpired = (token) => {
  const decoded = decodeJWT(token);
  if (!decoded || !decoded.exp) return true;
  return decoded.exp * 1000 < Date.now();
};

const getInitialSession = () => {
  const storedToken = localStorage.getItem('dewatering_token');
  if (storedToken && !isTokenExpired(storedToken)) {
    const decoded = decodeJWT(storedToken);
    const roleOrRoles = decoded.role || decoded.roles;
    const parsedRoles = Array.isArray(roleOrRoles) ? roleOrRoles : (roleOrRoles ? [roleOrRoles] : []);
    return {
      token: storedToken,
      isAuthenticated: true,
      user: {
        id: decoded.userId,
        userId: decoded.userId,
        email: decoded.email,
        nombre_completo: decoded.full_name || '',
        company: decoded.company || '',
        roles: parsedRoles,
        mfa_enabled: Boolean(decoded.mfa_enabled)
      }
    };
  }
  if (storedToken) {
    localStorage.removeItem('dewatering_token');
  }
  return { token: null, isAuthenticated: false, user: null };
};

export const AuthProvider = ({ children }) => {
  const initial = getInitialSession();
  const [user, setUser] = useState(initial.user);
  const [token, setToken] = useState(initial.token);
  const [isAuthenticated, setIsAuthenticated] = useState(initial.isAuthenticated);
  const [loading, setLoading] = useState(Boolean(initial.token));

  const applyProfilePayload = useCallback((p) => {
    if (!p) return;
    const parsedRoles = p.role ? [p.role] : [];
    setUser({
      id: p.id,
      userId: p.id,
      email: p.email,
      full_name: p.full_name || '',
      nombre_completo: p.full_name || '',
      company: p.company || '',
      phone: p.phone || '',
      position: p.position || '',
      avatar_url: p.avatar_url || null,
      roles: parsedRoles,
      mfa_enabled: Boolean(p.mfa_enabled)
    });
  }, []);

  const refreshProfile = useCallback(async () => {
    const currentToken = localStorage.getItem('dewatering_token');
    if (!currentToken || isTokenExpired(currentToken)) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/profile');
      applyProfilePayload(res.data?.user);
    } catch {
      // Mantener sesión decodificada del JWT si la red tarda
    } finally {
      setLoading(false);
    }
  }, [applyProfilePayload]);

  useEffect(() => {
    if (!token || isTokenExpired(token)) return undefined;
    let active = true;
    api.get('/auth/profile')
      .then((res) => {
        if (active) applyProfilePayload(res.data?.user);
      })
      .catch(() => {
        // Mantener sesión decodificada del JWT
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, applyProfilePayload]);

  const login = useCallback((newToken, userData) => {
    localStorage.setItem('dewatering_token', newToken);
    setToken(newToken);

    const decoded = decodeJWT(newToken);
    const userId = userData?.id || decoded?.userId;
    const roleOrRoles = userData?.role || decoded?.role || userData?.roles || decoded?.roles;
    const parsedRoles = Array.isArray(roleOrRoles) ? roleOrRoles : (roleOrRoles ? [roleOrRoles] : []);

    setUser({
      id: userId,
      userId,
      email: userData?.email || decoded?.email,
      full_name: userData?.full_name || userData?.nombre_completo || '',
      nombre_completo: userData?.full_name || userData?.nombre_completo || decoded?.nombre_completo || '',
      company: userData?.company || decoded?.company || '',
      avatar_url: userData?.avatar_url || null,
      roles: parsedRoles,
      mfa_enabled: Boolean(userData?.mfa_enabled ?? decoded?.mfa_enabled)
    });
    setIsAuthenticated(true);
    setLoading(false);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('dewatering_token');
    setToken(null);
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  const hasRole = useCallback((requiredRoles) => {
    if (!user || !user.roles) return false;
    return user.roles.some(role => requiredRoles.includes(role));
  }, [user]);

  const primaryRole = user?.roles?.includes('SUPER_ADMIN') ? 'SUPER_ADMIN'
    : user?.roles?.includes('OPERATOR') ? 'OPERATOR'
    : user?.roles?.includes('CLIENT') ? 'CLIENT'
    : null;

  return (
    <AuthContext.Provider value={{
      user,
      token,
      isAuthenticated,
      loading,
      login,
      logout,
      hasRole,
      primaryRole,
      refreshProfile
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }
  return context;
};

export default AuthContext;
