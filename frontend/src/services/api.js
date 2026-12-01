import axios from 'axios';

const PUBLIC_PATHS = [
  '/', '/login', '/register', '/forgot-password', '/mfa',
  '/nosotros', '/servicios', '/productos', '/capacitaciones',
  '/proyectos', '/descargas', '/blog', '/contacto'
];

// Instancia base de Axios: en producción (Docker/AWS) usa '/api' de Nginx; en desarrollo usa Vite proxy o localhost:3000
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : '/api'),
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('dewatering_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      const { status, data } = error.response;
      const errText = String(data?.error || '').toLowerCase();
      const isInvalidToken =
        status === 401 ||
        (status === 403 && (errText.includes('token') || errText.includes('corrupto')));

      if (isInvalidToken && !error.config?.url?.includes('/auth/login') && !error.config?.url?.includes('/auth/mfa')) {
        localStorage.removeItem('dewatering_token');
        if (!PUBLIC_PATHS.includes(window.location.pathname)) {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
