import apiClient from './apiClient';

const backupService = {
  // Dashboard & History
  getDashboard: () => apiClient.get('/admin/backup-system/dashboard'),
  getBackups: (params = {}) => apiClient.get('/admin/backup-system/backups', { params }),
  getBackupById: (id) => apiClient.get(`/admin/backup-system/backups/${id}`),
  createBackup: (data) => apiClient.post('/admin/backup-system/backups', data),
  verifyBackup: (id) => apiClient.post(`/admin/backup-system/backups/${id}/verify`),
  downloadBackup: (id, fileId = null, raw = false) =>
    apiClient.get(`/admin/backup-system/backups/${id}/download`, {
      params: { ...(fileId ? { file_id: fileId } : {}), ...(raw ? { raw: 1 } : {}) },
      responseType: 'blob',
    }),
  deleteBackup: (id) => apiClient.delete(`/admin/backup-system/backups/${id}`),

  // Point-in-Time Recovery (PITR)
  getPitrStatus: () => apiClient.get('/admin/backup-system/pitr/status'),
  archiveBinlogs: (encrypt = true) =>
    apiClient.post('/admin/backup-system/pitr/archive', { encrypt }),

  // Independent Storage Targets
  getStorageLocations: () => apiClient.get('/admin/backup-system/storage'),
  createStorageLocation: (data) => apiClient.post('/admin/backup-system/storage', data),
  updateStorageLocation: (id, data) => apiClient.put(`/admin/backup-system/storage/${id}`, data),
  deleteStorageLocation: (id) => apiClient.delete(`/admin/backup-system/storage/${id}`),
  testStorageLocation: (id) => apiClient.post(`/admin/backup-system/storage/${id}/test`),

  // Automated Schedules, Retention Policies & Settings
  getSchedules: () => apiClient.get('/admin/backup-system/schedules'),
  createSchedule: (data) => apiClient.post('/admin/backup-system/schedules', data),
  updateSchedule: (id, data) => apiClient.put(`/admin/backup-system/schedules/${id}`, data),
  deleteSchedule: (id) => apiClient.delete(`/admin/backup-system/schedules/${id}`),
  getRetentionPolicies: () => apiClient.get('/admin/backup-system/retention'),
  saveRetentionPolicy: (id, data) =>
    id
      ? apiClient.put(`/admin/backup-system/retention/${id}`, data)
      : apiClient.post('/admin/backup-system/retention', data),
  getSettings: () => apiClient.get('/admin/backup-system/settings'),
  updateSettings: (data) => apiClient.put('/admin/backup-system/settings', data),

  // Recovery Workflows & Alerts
  getRecoveries: () => apiClient.get('/admin/backup-system/recoveries'),
  getRecoveryById: (id) => apiClient.get(`/admin/backup-system/recoveries/${id}`),
  executeRecovery: (data) => apiClient.post('/admin/backup-system/recoveries', data),
  dropStagingDatabase: (dbName) =>
    apiClient.delete(`/admin/backup-system/recoveries/staging/${encodeURIComponent(dbName)}`),
  resolveAlert: (id) => apiClient.patch(`/admin/backup-system/alerts/${id}/resolve`),
};

export default backupService;
