import apiClient from './apiClient';

const reportService = {
  getStudentReports: (params = {}) => apiClient.get('/admin/reports/students', { params }),
  getCourseReports: (params = {}) => apiClient.get('/admin/reports/courses', { params }),
  getEnrollmentReports: (params = {}) =>
    apiClient.get('/admin/reports/enrollments', { params }),
  getFinancialReports: (params = {}) =>
    apiClient.get('/admin/reports/financial', { params }),
  getProgressReports: (params = {}) =>
    apiClient.get('/admin/reports/learning-progress', { params }),
};

export default reportService;
