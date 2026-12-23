import apiClient from './apiClient';

const courseService = {
  // Public endpoints
  getPublicCourses: (params = {}) => apiClient.get('/courses', { params }),
  getFeaturedCourses: (params = {}) => apiClient.get('/courses/featured', { params }),
  getLatestCourses: (params = {}) => apiClient.get('/courses/latest', { params }),
  getCourseBySlugOrId: (slugOrId) => apiClient.get(`/courses/${slugOrId}`),
  getCategories: (params = {}) => apiClient.get('/categories', { params }),
  getInstructors: (params = {}) => apiClient.get('/instructors', { params }),
  getInstructorById: (id) => apiClient.get(`/instructors/${id}`),
  getCourseReviews: (courseId, params = {}) =>
    apiClient.get(`/courses/${courseId}/reviews`, { params }),
  submitCourseReview: (courseId, payload) =>
    apiClient.post(`/courses/${courseId}/reviews`, payload),

  // Student course access
  getMyCourses: (params = {}) => apiClient.get('/student/courses', { params }),
  getMyCourseDetails: (courseId) => apiClient.get(`/student/courses/${courseId}`),
  getRecommendedCourses: (params = {}) =>
    apiClient.get('/student/courses/recommended', { params }),

  // Admin Course CRUD
  getAdminCourses: (params = {}) => apiClient.get('/admin/courses', { params }),
  getAdminCourseById: (id) => apiClient.get(`/admin/courses/${id}`),
  createCourse: (data) => apiClient.post('/admin/courses', data),
  updateCourse: (id, data) => apiClient.put(`/admin/courses/${id}`, data),
  deleteCourse: (id) => apiClient.delete(`/admin/courses/${id}`),
  updateCourseStatus: (id, status) =>
    apiClient.patch(`/admin/courses/${id}/status`, { status }),
  uploadCourseThumbnail: (formData) =>
    apiClient.post('/admin/courses/thumbnail', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  // Admin Categories CRUD
  getAdminCategories: (params = {}) => apiClient.get('/admin/categories', { params }),
  createCategory: (data) => apiClient.post('/admin/categories', data),
  updateCategory: (id, data) => apiClient.put(`/admin/categories/${id}`, data),
  deleteCategory: (id) => apiClient.delete(`/admin/categories/${id}`),

  // Admin Instructors CRUD
  getAdminInstructors: (params = {}) => apiClient.get('/admin/instructors', { params }),
  createInstructor: (data) => apiClient.post('/admin/instructors', data),
  updateInstructor: (id, data) => apiClient.put(`/admin/instructors/${id}`, data),
  deleteInstructor: (id) => apiClient.delete(`/admin/instructors/${id}`),

  // Admin Reviews moderation
  getAdminReviews: (params = {}) => apiClient.get('/admin/reviews', { params }),
  updateReviewStatus: (id, status) =>
    apiClient.patch(`/admin/reviews/${id}/status`, { status }),
  deleteReview: (id) => apiClient.delete(`/admin/reviews/${id}`),
};

export default courseService;
