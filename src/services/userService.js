import apiClient from './apiClient';

const userService = {
  // Student self-service endpoints
  getStudentDashboard: (studentId) =>
    apiClient.get(`/students/${studentId}/dashboard`),
  getProfile: (studentId) =>
    apiClient.get(`/students/${studentId}/profile`),
  updateProfile: (studentId, data) =>
    apiClient.put(`/students/${studentId}/profile`, data),
  uploadProfilePicture: (studentId, formData) =>
    apiClient.post(`/students/${studentId}/avatar`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  changePassword: (data) => apiClient.post('/auth/change-password', data),
  getSecuritySettings: (studentId) =>
    apiClient.get(`/students/${studentId}/security`),
  updateSecuritySettings: (studentId, data) =>
    apiClient.put(`/students/${studentId}/security`, data),
  getCertificates: (studentId) =>
    apiClient.get(`/students/${studentId}/certificates`),
  downloadCertificate: (certificateId) =>
    apiClient.get(`/certificates/${certificateId}/download`, {
      responseType: 'blob',
    }),
  getMessages: (params = {}) => apiClient.get('/messages', { params }),
  sendMessage: (payload) => apiClient.post('/messages', payload),
  getSupportTickets: (params = {}) => apiClient.get('/support-tickets', { params }),
  createSupportTicket: (payload) => apiClient.post('/support-tickets', payload),
  replySupportTicket: (ticketId, payload) =>
    apiClient.post(`/support-tickets/${ticketId}/reply`, payload),

  // Admin student management endpoints
  getStudents: (params = {}) => apiClient.get('/admin/students', { params }),
  getStudentById: (id) => apiClient.get(`/admin/students/${id}`),
  createStudent: (data) => apiClient.post('/admin/students', data),
  updateStudent: (id, data) => apiClient.put(`/admin/students/${id}`, data),
  deleteStudent: (id) => apiClient.delete(`/admin/students/${id}`),
  updateStudentStatus: (id, status, reason = '') =>
    apiClient.patch(`/admin/students/${id}/status`, { status, reason }),
  getStudentEnrollments: (id, params = {}) =>
    apiClient.get(`/admin/students/${id}/enrollments`, { params }),
  getStudentProgress: (id, params = {}) =>
    apiClient.get(`/admin/students/${id}/progress`, { params }),
  getStudentPayments: (id, params = {}) =>
    apiClient.get(`/admin/students/${id}/payments`, { params }),
  getStudentCertificates: (id, params = {}) =>
    apiClient.get(`/admin/students/${id}/certificates`, { params }),
};

export default userService;
