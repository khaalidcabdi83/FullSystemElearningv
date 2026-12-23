import apiClient from './apiClient';

const lessonService = {
  // Student lesson endpoints
  getMyLessons: (params = {}) => apiClient.get('/student/lessons', { params }),
  getCourseLessons: (courseId) => apiClient.get(`/student/courses/${courseId}/lessons`),
  getLessonDetails: (lessonId) => apiClient.get(`/student/lessons/${lessonId}`),
  markLessonCompleted: (lessonId, completed = true) =>
    apiClient.post(`/student/lessons/${lessonId}/progress`, { completed }),
  getLearningProgress: (params = {}) => apiClient.get('/student/progress', { params }),

  // Admin lesson CRUD
  getAdminLessons: (params = {}) => apiClient.get('/admin/lessons', { params }),
  getAdminLessonById: (id) => apiClient.get(`/admin/lessons/${id}`),
  createLesson: (data) => apiClient.post('/admin/lessons', data),
  updateLesson: (id, data) => apiClient.put(`/admin/lessons/${id}`, data),
  deleteLesson: (id) => apiClient.delete(`/admin/lessons/${id}`),
  updateLessonStatus: (id, status) =>
    apiClient.patch(`/admin/lessons/${id}/status`, { status }),
  reorderLessons: (courseId, orderedIds) =>
    apiClient.post(`/admin/courses/${courseId}/lessons/reorder`, { orderedIds }),
};

export default lessonService;
