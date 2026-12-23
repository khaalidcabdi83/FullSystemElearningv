import apiClient from './apiClient';

const paymentService = {
  // Student endpoints
  getMyPayments: (params = {}) => apiClient.get('/student/payments', { params }),
  initiatePayment: (payload) => apiClient.post('/student/payments', payload),
  getReceipt: (paymentId) => apiClient.get(`/student/payments/${paymentId}/receipt`),

  // Admin Financial Management
  getAdminPayments: (params = {}) => apiClient.get('/admin/payments', { params }),
  getPaymentById: (id) => apiClient.get(`/admin/payments/${id}`),
  updatePaymentStatus: (id, status, note = '') =>
    apiClient.patch(`/admin/payments/${id}/status`, { status, note }),
  recordManualPayment: (data) => apiClient.post('/admin/payments', data),
  getRefunds: (params = {}) => apiClient.get('/admin/refunds', { params }),
  createRefund: (data) => apiClient.post('/admin/refunds', data),
  updateRefundStatus: (id, status) =>
    apiClient.patch(`/admin/refunds/${id}/status`, { status }),
  getRevenueReports: (params = {}) => apiClient.get('/admin/reports/revenue', { params }),
};

export default paymentService;
