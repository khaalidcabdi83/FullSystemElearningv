import axios from 'axios';
import { TOKEN_STORAGE_KEY } from '../utils/constants';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost/AQoonL_LEarning/api';
const API_TIMEOUT = Number(import.meta.env.VITE_API_TIMEOUT || 15000);

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  withCredentials: false,
});

// Request interceptor: attach JWT / Bearer token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: handle session expiration & suspended accounts globally
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const errorCode = error.response?.data?.code;
    const message = error.response?.data?.message || '';

    if (status === 401) {
      window.dispatchEvent(
        new CustomEvent('aqoonlearn:session-expired', {
          detail: { message: message || 'Your session has expired. Please sign in again.' },
        })
      );
    } else if (
      status === 403 &&
      (errorCode === 'ACCOUNT_SUSPENDED' || /suspend/i.test(message))
    ) {
      window.dispatchEvent(
        new CustomEvent('aqoonlearn:account-suspended', {
          detail: { message: message || 'Your account has been suspended.' },
        })
      );
    }

    return Promise.reject(error);
  }
);

export default apiClient;
