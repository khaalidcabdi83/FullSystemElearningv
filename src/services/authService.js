import apiClient from './apiClient';

const authService = {
  // Student / Public authentication
  login: (credentials) => apiClient.post('/auth/login', credentials),
  register: (payload) => apiClient.post('/auth/register', payload),
  forgotPassword: (email) => apiClient.post('/auth/forgot-password', { email }),
  resetPassword: (payload) => apiClient.post('/auth/reset-password', payload),
  logout: () => apiClient.post('/auth/logout'),
  me: () => apiClient.get('/auth/me'),
  refreshToken: () => apiClient.post('/auth/refresh'),
  verifyEmail: (token) => apiClient.post('/auth/verify-email', { token }),

  // Dedicated Admin Portal authentication & First-Time Super Admin Setup
  getSetupStatus: () => apiClient.get('/admin/setup/status'),
  createInitialSuperAdmin: (payload) => apiClient.post('/admin/setup', payload),
  adminLogin: (credentials) => apiClient.post('/admin/auth/login', credentials),
  adminMe: () => apiClient.get('/admin/auth/me'),
  adminLogout: () => apiClient.post('/admin/auth/logout'),

  // Individual Persistent Theme & Language Preferences
  getTheme: () => apiClient.get('/auth/theme'),
  updateTheme: (theme) => apiClient.put('/auth/theme', { theme_preference: theme }),
  getLanguage: () => apiClient.get('/auth/language'),
  updateLanguage: (lang) => apiClient.put('/auth/language', { language_preference: lang }),
};

export default authService;
