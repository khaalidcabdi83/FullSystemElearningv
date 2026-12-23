import apiClient from './apiClient';

const enrollmentService = {
  // Student endpoints
  requestEnrollment: (courseId, payload = {}) =>
    apiClient.post('/student/enrollments', { course_id: courseId, ...payload }),
  getMyEnrollments: (params = {}) =>
    apiClient.get('/student/enrollments', { params }),
  cancelEnrollment: (id) =>
    apiClient.patch(`/student/enrollments/${id}/cancel`),
  getCompletedCourses: (params = {}) =>
    apiClient.get('/student/courses/completed', { params }),

  // Admin endpoints
  getAdminEnrollments: (params = {}) =>
    apiClient.get('/admin/enrollments', { params }),
  getEnrollmentById: (id) =>
    apiClient.get(`/admin/enrollments/${id}`),
  approveEnrollment: (id, note = '') =>
    apiClient.patch(`/admin/enrollments/${id}/approve`, { note }),
  rejectEnrollment: (id, reason = '') =>
    apiClient.patch(`/admin/enrollments/${id}/reject`, { reason }),
  revokeEnrollment: (id, reason = '') =>
    apiClient.patch(`/admin/enrollments/${id}/revoke`, { reason }),
  deleteEnrollment: (id) =>
    apiClient.delete(`/admin/enrollments/${id}`),
};

export default enrollmentService;
