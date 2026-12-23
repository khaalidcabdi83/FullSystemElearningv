import apiClient from './apiClient';

const contentService = {
  // Public CMS read endpoints
  getSiteBootstrap: () => apiClient.get('/cms/bootstrap'),
  getPageContent: (pageKey) => apiClient.get(`/cms/pages/${pageKey}`),
  getNavigationMenu: () => apiClient.get('/cms/navigation'),
  getFooterContent: () => apiClient.get('/cms/footer'),
  getHeroSections: () => apiClient.get('/cms/heroes'),
  getBanners: () => apiClient.get('/cms/banners'),
  getTestimonials: (params = {}) => apiClient.get('/cms/testimonials', { params }),
  getFaqs: (params = {}) => apiClient.get('/cms/faqs', { params }),
  getStats: () => apiClient.get('/cms/statistics'),
  getWhyChooseUs: () => apiClient.get('/cms/why-choose-us'),
  getSeoMetadata: (pageKey) => apiClient.get(`/cms/seo/${pageKey}`),

  // Public interactions
  submitContactForm: (payload) => apiClient.post('/public/contact', payload),
  subscribeNewsletter: (email) => apiClient.post('/public/newsletter/subscribe', { email }),

  // Admin CMS Page & Document CRUD
  getAdminPage: (pageKey) => apiClient.get(`/admin/cms/pages/${pageKey}`),
  saveAdminPage: (pageKey, data) => apiClient.put(`/admin/cms/pages/${pageKey}`, data),
  updateAdminPageStatus: (pageKey, status) =>
    apiClient.patch(`/admin/cms/pages/${pageKey}/status`, { status }),

  // Generic Admin CMS collection CRUD (heroes, banners, testimonials, faqs, navigation, seo, media)
  getCollection: (resource, params = {}) =>
    apiClient.get(`/admin/cms/${resource}`, { params }),
  createCollectionItem: (resource, data) =>
    apiClient.post(`/admin/cms/${resource}`, data),
  updateCollectionItem: (resource, id, data) =>
    apiClient.put(`/admin/cms/${resource}/${id}`, data),
  deleteCollectionItem: (resource, id) =>
    apiClient.delete(`/admin/cms/${resource}/${id}`),
  updateCollectionItemStatus: (resource, id, statusPayload) =>
    apiClient.patch(`/admin/cms/${resource}/${id}/status`, statusPayload),
  uploadMediaAsset: (formData) =>
    apiClient.post('/admin/cms/media/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

export default contentService;
