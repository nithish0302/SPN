import axios from 'axios';
import { useAuthStore } from '../store/authStore';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
});

// Request Interceptor: Attach JWT Token
api.interceptors.request.use(
  (config) => {
    const { token } = useAuthStore.getState();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Handle 401 Unauthorized globally
api.interceptors.response.use(
  (response) => {
    const path = response.config.url?.split('?')[0]
    const listPaths = ['/workers', '/towel-types', '/colors', '/beams', '/customers', '/warps']
    if (response.config.method === 'get' && listPaths.includes(path) && !Array.isArray(response.data?.data)) {
      throw new Error('Incomplete list response. Reload this screen.')
    }
    return response
  },
  (error) => {
    if (error.response?.status === 401 && useAuthStore.getState().token &&
        error.config?.headers?.Authorization === 'Bearer ' + useAuthStore.getState().token) {
      // Token is expired or invalid, auto-logout
      useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  }
);

export default api;
