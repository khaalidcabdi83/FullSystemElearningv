import apiClient from './apiClient';

const adminService = {
  // Dashboard & Activity Center
  getDashboardSummary: () => apiClient.get('/admin/dashboard/summary'),
  getAnalytics: (params = {}) => apiClient.get('/admin/dashboard/analytics', { params }),
  getSystemActivities: (params = {}) => apiClient.get('/admin/system-activities', { params }),

  // Administrator Account Management
  getAdmins: (params = {}) => apiClient.get('/admin/administrators', { params }),
  getAdminById: (id) => apiClient.get(`/admin/administrators/${id}`),
  createAdmin: (data) => apiClient.post('/admin/administrators', data),
  updateAdmin: (id, data) => apiClient.put(`/admin/administrators/${id}`, data),
  resetAdminPassword: (id, payload) =>
    apiClient.post(`/admin/administrators/${id}/reset-password`, payload),
  updateAdminStatus: (id, status) =>
    apiClient.patch(`/admin/administrators/${id}/status`, { status }),
  deleteAdmin: (id) => apiClient.delete(`/admin/administrators/${id}`),
  getAdminActivityLogs: (params = {}) => apiClient.get('/admin/activity-logs', { params }),

  // Roles & Permissions
  getRoles: (params = {}) => apiClient.get('/admin/roles', { params }),
  createRole: (data) => apiClient.post('/admin/roles', data),
  updateRole: (id, data) => apiClient.put(`/admin/roles/${id}`, data),
  deleteRole: (id) => apiClient.delete(`/admin/roles/${id}`),
  getPermissions: () => apiClient.get('/admin/permissions'),
  updateRolePermissions: (roleId, permissions) =>
    apiClient.put(`/admin/roles/${roleId}/permissions`, { permissions }),

  // System Management
  getSystemSettings: (group) =>
    apiClient.get('/admin/settings', { params: group ? { group } : {} }),
  updateSystemSettings: (group, data) =>
    apiClient.put(`/admin/settings/${group}`, data),
  getBackups: () => apiClient.get('/admin/backups'),
  createBackup: () => apiClient.post('/admin/backups'),
  downloadBackup: (id) =>
    apiClient.get(`/admin/backups/${id}/download`, { responseType: 'blob' }),
  getSystemLogs: (params = {}) => apiClient.get('/admin/system-logs', { params }),

  // Global admin search
  globalSearch: (q) => apiClient.get('/admin/search', { params: { q } }),
};

export default adminService;
